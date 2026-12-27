import { ipcRenderer } from 'electron'

// Minimal read-only MediaSession + player bar bridge for AURA's companion music window.
// Does NOT modify playback, DRM, or authentication flows.
let lastSignature = ''
let lastTrackKey = ''
let lastDurationMs = 0
let lastReportedPosMs = 0
let lastVideoId = ''
let lastVideoTitle = ''
let awaitingFreshMediaPos = false
let prevTrackEndPosMs = 0
let prevTrackDurationMs = 0
let trackChangedAtMs = 0
let started = false
let tickTimer: ReturnType<typeof setInterval> | null = null
let debouncedTimer: ReturnType<typeof setTimeout> | null = null
let playerBarObserver: MutationObserver | null = null
let observedPlayerBar: Element | null = null
const attachedMedia = new WeakSet<HTMLMediaElement>()

function findActiveMediaElement(): HTMLMediaElement | null {
  const els = Array.from(document.querySelectorAll('video, audio')) as HTMLMediaElement[]
  if (els.length === 0) return null

  const playing = els.find((m) => !m.paused && !m.ended && m.readyState >= 1)
  if (playing) return playing

  const mainVideo = document.querySelector('video.html5-main-video') as HTMLMediaElement | null
  if (mainVideo && (mainVideo.currentSrc || mainVideo.readyState > 0 || (Number.isFinite(mainVideo.duration) && mainVideo.duration > 0))) {
    return mainVideo
  }

  const loaded = els.find((m) => Boolean(m.currentSrc) || (Number.isFinite(m.duration) && m.duration > 0))
  return loaded ?? els[0]
}

function getVideoIdFromUrl(): string {
  try {
    const u = new URL(location.href)
    return (u.searchParams.get('v') ?? '').trim()
  } catch {
    return ''
  }
}

function readYtmPlayerBar(): {
  title: string
  artist: string
  album: string
  artworkUrl: string | null
} {
  const bar = document.querySelector('ytmusic-player-bar')
  if (!bar) return { title: '', artist: '', album: '', artworkUrl: null }

  const title = bar.querySelector('.title')?.textContent?.trim() ?? ''
  const byText = bar.querySelector('.byline')?.textContent?.trim() ?? ''
  let artist = ''
  let album = ''
  if (byText) {
    const parts = byText.split('•').map((s) => s.trim()).filter(Boolean)
    artist = parts[0] || ''
    // Second segment is usually album; ignore view/like/year-only strings
    const second = parts[1] || ''
    if (second && !/^\d[\d.,]*[kmb]?\s*(views?|plays?|likes?)/i.test(second) && !/^\d{4}$/.test(second)) {
      album = second
    }
  }
  const img = bar.querySelector('img.image, img') as HTMLImageElement | null
  const artworkUrl = img?.currentSrc || img?.src || null
  return { title, artist, album, artworkUrl }
}

function pickBestArtwork(msMeta: MediaMetadata | null | undefined): string | null {
  if (!msMeta?.artwork || msMeta.artwork.length === 0) return null
  const sorted = [...msMeta.artwork].sort((a, b) => {
    const aw = parseInt((a.sizes ?? '0').split('x')[0] || '0', 10)
    const bw = parseInt((b.sizes ?? '0').split('x')[0] || '0', 10)
    return bw - aw
  })
  return sorted[0]?.src ?? null
}

function getSnapshot() {
  const media = findActiveMediaElement()
  const ms = navigator.mediaSession
  const meta = ms?.metadata
  const videoId = getVideoIdFromUrl()
  const isYtMusic = location.hostname.includes('music.youtube.com')

  const dom = isYtMusic ? readYtmPlayerBar() : { title: '', artist: '', album: '', artworkUrl: null }
  const metaTitle = (meta?.title ?? '').trim()
  const metaArtist = (meta?.artist ?? '').trim()
  const metaAlbum = (meta?.album ?? '').trim()
  const metaArt = pickBestArtwork(meta)

  let title = ''
  let artist = ''
  let album = ''
  let artworkUrl: string | null = null

  if (isYtMusic && dom.title) {
    // Prefer ytmusic-player-bar DOM because MediaSession metadata frequently lags behind autoplay changes
    title = dom.title
    const metaMatchesDom = metaTitle.toLowerCase() === dom.title.toLowerCase()
    artist = dom.artist || (metaMatchesDom ? metaArtist : '')
    album = dom.album || (metaMatchesDom ? metaAlbum : '')
    artworkUrl = (metaMatchesDom ? metaArt : null) || dom.artworkUrl
  } else {
    // Guard against stale MediaSession title right after a YouTube SPA videoId switch
    const metaLikelyStale = Boolean(videoId && lastVideoId && videoId !== lastVideoId && metaTitle && metaTitle === lastVideoTitle)
    if (metaTitle && !metaLikelyStale) {
      title = metaTitle
      artist = metaArtist
      album = metaAlbum
      artworkUrl = metaArt
    } else if (!isYtMusic && location.hostname.includes('youtube.com')) {
      const watchTitle = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.title yt-formatted-string')?.textContent?.trim() ?? ''
      const channelName = document.querySelector('#channel-name a, ytd-channel-name a')?.textContent?.trim() ?? ''
      if (watchTitle && watchTitle !== lastVideoTitle) {
        title = watchTitle
        artist = channelName
      }
    }
  }

  const isPlaying = media
    ? !media.paused && !media.ended && media.readyState >= 2
    : ms?.playbackState === 'playing'

  let positionMs = media && Number.isFinite(media.currentTime) ? Math.max(0, Math.round(media.currentTime * 1000)) : 0
  let durationMs = media && Number.isFinite(media.duration) ? Math.max(0, Math.round(media.duration * 1000)) : 0
  const playbackRate = media && Number.isFinite(media.playbackRate) ? media.playbackRate : 1

  const trackKey = title ? `${videoId}|${title.toLowerCase()}|${artist.toLowerCase()}` : ''
  const isNewTrack = Boolean(trackKey && trackKey !== lastTrackKey)
  const hadPreviousTrack = Boolean(lastTrackKey)
  const nowMs = Date.now()

  if (isNewTrack && hadPreviousTrack) {
    prevTrackEndPosMs = lastReportedPosMs
    prevTrackDurationMs = lastDurationMs
    trackChangedAtMs = nowMs
    const looksStaleFromPrev =
      media?.ended ||
      durationMs <= 0 ||
      (prevTrackEndPosMs > 5000 && Math.abs(positionMs - prevTrackEndPosMs) < 12000) ||
      (prevTrackDurationMs > 0 && positionMs > 5000 && Math.abs(positionMs - prevTrackDurationMs) < 12000) ||
      (durationMs > 0 && positionMs >= durationMs - 500)

    if (looksStaleFromPrev) {
      awaitingFreshMediaPos = true
      positionMs = 0
      if (durationMs > 0 && prevTrackDurationMs > 0 && Math.abs(durationMs - prevTrackDurationMs) < 1000) {
        durationMs = 0
      }
    } else {
      awaitingFreshMediaPos = false
    }
  } else if (awaitingFreshMediaPos) {
    const timelineIsFresh =
      !media?.ended &&
      (positionMs < 10000 ||
        positionMs < prevTrackEndPosMs - 15000 ||
        nowMs - trackChangedAtMs > 8000)
    if (timelineIsFresh) {
      awaitingFreshMediaPos = false
    } else {
      positionMs = Math.max(0, nowMs - trackChangedAtMs)
      if (durationMs > 0 && prevTrackDurationMs > 0 && Math.abs(durationMs - prevTrackDurationMs) < 1000) {
        durationMs = 0
      }
    }
  }

  if (videoId && title && videoId !== lastVideoId) {
    lastVideoId = videoId
    lastVideoTitle = title
  } else if (title && !videoId) {
    lastVideoTitle = title
  }

  return {
    media,
    trackKey,
    videoId,
    title,
    artist,
    album,
    artworkUrl,
    isPlaying,
    positionMs,
    durationMs,
    playbackRate,
    url: location.href
  }
}

function attachMediaListeners(media: HTMLMediaElement | null) {
  if (!media || attachedMedia.has(media)) return
  attachedMedia.add(media)
  const events = ['play', 'pause', 'ended', 'loadedmetadata', 'durationchange', 'seeked', 'emptied', 'playing']
  for (const evt of events) {
    media.addEventListener(evt, scheduleTick, { passive: true })
  }
}

function ensurePlayerBarObserver() {
  if (!location.hostname.includes('music.youtube.com')) return
  const bar = document.querySelector('ytmusic-player-bar')
  if (!bar || bar === observedPlayerBar) return
  playerBarObserver?.disconnect()
  observedPlayerBar = bar
  playerBarObserver = new MutationObserver(() => scheduleTick())
  playerBarObserver.observe(bar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] })
}

function scheduleTick() {
  if (debouncedTimer) return
  debouncedTimer = setTimeout(() => {
    debouncedTimer = null
    tick()
  }, 60)
}

function tick() {
  try {
    ensurePlayerBarObserver()
    const snap = getSnapshot()
    attachMediaListeners(snap.media)

    if (!snap.title) {
      lastSignature = ''
      lastTrackKey = ''
      awaitingFreshMediaPos = false
      return
    }

    if (snap.trackKey !== lastTrackKey) {
      lastTrackKey = snap.trackKey
      lastDurationMs = snap.durationMs
      lastReportedPosMs = snap.positionMs
    } else {
      if (snap.durationMs > 0) lastDurationMs = snap.durationMs
      if (!awaitingFreshMediaPos) lastReportedPosMs = snap.positionMs
    }

    const sig = `${snap.videoId}|${snap.title}|${snap.artist}|${snap.album}|${snap.artworkUrl ?? ''}|${snap.isPlaying}|${Math.floor(snap.positionMs / 1000)}|${Math.floor(snap.durationMs / 1000)}`
    if (sig !== lastSignature) {
      lastSignature = sig
      ipcRenderer.send('companion:media-report', {
        videoId: snap.videoId || undefined,
        title: snap.title,
        artist: snap.artist,
        album: snap.album,
        artworkUrl: snap.artworkUrl,
        isPlaying: snap.isPlaying,
        positionMs: snap.positionMs,
        durationMs: snap.durationMs,
        playbackRate: snap.playbackRate,
        url: snap.url
      })
    }
  } catch {
    // ignore transient DOM errors
  }
}

function startBridge() {
  if (started) return
  started = true
  ensurePlayerBarObserver()
  tick()
  tickTimer = setInterval(tick, 500)
  window.addEventListener('beforeunload', () => {
    if (tickTimer) {
      clearInterval(tickTimer)
      tickTimer = null
    }
    if (debouncedTimer) {
      clearTimeout(debouncedTimer)
      debouncedTimer = null
    }
    playerBarObserver?.disconnect()
    playerBarObserver = null
    observedPlayerBar = null
  })
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startBridge, { once: true })
} else {
  startBridge()
}
