import { ipcRenderer } from 'electron'

// Minimal read-only MediaSession bridge for AURA's companion music window.
// Does NOT modify playback, DRM, or authentication flows.
let lastSignature = ''

function getSnapshot() {
  const media = document.querySelector('video, audio') as HTMLMediaElement | null
  const ms = navigator.mediaSession
  const meta = ms?.metadata

  let title = meta?.title ?? ''
  let artist = meta?.artist ?? ''
  let album = meta?.album ?? ''
  let artworkUrl: string | null = null

  if (meta?.artwork && meta.artwork.length > 0) {
    const sorted = [...meta.artwork].sort((a, b) => {
      const aw = parseInt((a.sizes ?? '0').split('x')[0] || '0', 10)
      const bw = parseInt((b.sizes ?? '0').split('x')[0] || '0', 10)
      return bw - aw
    })
    artworkUrl = sorted[0]?.src ?? null
  }

  // Fallback to page metadata for YouTube Music / YouTube when MediaSession lags
  if (!title) {
    const ytmTitle = document.querySelector('ytmusic-player-bar .title')
    const ytmByline = document.querySelector('ytmusic-player-bar .byline')
    if (ytmTitle?.textContent) {
      title = ytmTitle.textContent.trim()
      const byText = ytmByline?.textContent?.trim() ?? ''
      if (byText) {
        const parts = byText.split('•').map((s: string) => s.trim())
        artist = parts[0] || artist
        album = parts[1] || album
      }
    }
  }

  const isPlaying = media
    ? !media.paused && !media.ended && media.readyState >= 2
    : ms?.playbackState === 'playing'

  const positionMs = media && Number.isFinite(media.currentTime) ? Math.round(media.currentTime * 1000) : 0
  const durationMs = media && Number.isFinite(media.duration) ? Math.round(media.duration * 1000) : 0
  const playbackRate = media && Number.isFinite(media.playbackRate) ? media.playbackRate : 1

  return {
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

function tick() {
  try {
    const snap = getSnapshot()
    if (!snap.title) return
    const sig = `${snap.title}|${snap.artist}|${snap.isPlaying}|${Math.floor(snap.positionMs / 1000)}|${Math.floor(snap.durationMs / 1000)}`
    if (sig !== lastSignature) {
      lastSignature = sig
      ipcRenderer.send('companion:media-report', snap)
    }
  } catch {
    // ignore transient DOM errors
  }
}

window.addEventListener('DOMContentLoaded', () => {
  setInterval(tick, 500)
})
