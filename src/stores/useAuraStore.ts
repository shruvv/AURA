import { create } from 'zustand'
import type {
  AmbientPalette,
  AuraSettings,
  CompanionService,
  LyricsDocument,
  LyricsSearchResult,
  MediaSessionInfo,
  NavRoute,
  PlaybackState,
  Playlist,
  RecentItem,
  SpotifyStatus,
  Track
} from '../types/aura'
import {
  APPEARANCE_PRESETS,
  DEFAULT_PALETTE,
  DEFAULT_SETTINGS,
  type AppearancePresetId
} from '../types/aura'
import { extractPaletteFromArtwork } from '../engines/ambient/colorExtractor'
import { fetchLyricsForTrack, applySearchResultToTrack } from '../services/lyrics/lyricsService'
import { buildTrackLyricsKey, dedupeRecentItems, isSameCanonicalTrack } from '../services/lyrics/lyricsMatcher'
import { localAudio } from '../services/music/audioEngine'

let lyricsRequestId = 0
let paletteRequestId = 0
let lyricsRequestedForDurationMs = 0
let awaitingFreshTimeline = false
let prevPosBeforeChangeMs = 0
let prevDurBeforeChangeMs = 0
let trackChangedAtMs = 0
let saveSettingsTimer: ReturnType<typeof setTimeout> | null = null
let savePlaybackTimer: ReturnType<typeof setTimeout> | null = null
let setRemoteVolumeTimer: ReturnType<typeof setTimeout> | null = null
let lastSavedPlaybackAt = 0

export interface AuraStore {
  initialized: boolean
  route: NavRoute
  maximized: boolean
  fullscreen: boolean
  windowFocused: boolean
  floatingOpen: boolean
  companionOpen: boolean
  companionService: CompanionService
  spotifyStatus: SpotifyStatus

  // Playback
  playbackMode: 'live' | 'local'
  activeTrack: Track | null
  isPlaying: boolean
  positionMs: number
  durationMs: number
  playbackRate: number
  capturedAtMs: number
  sourceKind: PlaybackState['sourceKind']
  activeAppId: string | null
  sessions: MediaSessionInfo[]
  controls: PlaybackState['controls']
  bridgeAvailable: boolean
  bridgeError: string | null
  statusBanner: string | null

  // Lyrics
  lyrics: LyricsDocument | null
  lyricsLoading: boolean
  lyricsError: string | null

  // Visuals
  palette: AmbientPalette
  settings: AuraSettings
  offsetsByTrackKey: Record<string, number>

  // Collections
  localTracks: Track[]
  playlists: Playlist[]
  recent: RecentItem[]
  queue: Track[]

  // Actions
  init: () => Promise<void>
  setRoute: (route: NavRoute) => void
  updateSettings: (patch: Partial<AuraSettings>) => void
  applyAppearancePreset: (preset: Exclude<AppearancePresetId, 'custom'>) => void
  resetSettings: () => void
  setFullscreen: (enabled: boolean) => Promise<void>
  toggleFloating: () => Promise<void>
  openCompanion: (service: CompanionService, searchQuery?: string) => Promise<void>
  closeCompanion: () => Promise<void>
  selectGsmtcSession: (appId: string | null) => Promise<void>
  setSpotifyClientId: (clientId: string) => Promise<void>
  loginSpotify: (clientId?: string) => Promise<void>
  logoutSpotify: () => Promise<void>

  // Playback controls
  togglePlayPause: () => Promise<void>
  nextTrack: () => Promise<void>
  prevTrack: () => Promise<void>
  seekTo: (positionMs: number) => Promise<void>
  playLocalTrack: (track: Track, replaceQueue?: Track[]) => Promise<void>
  playTrack: (track: Track) => Promise<void>
  returnToLiveMode: () => Promise<void>

  // Lyrics actions
  refreshLyrics: () => Promise<void>
  applyManualLyrics: (result: LyricsSearchResult) => Promise<void>
  nudgeSyncOffset: (deltaMs: number) => void
  setSyncOffsetForCurrent: (offsetMs: number) => void
  clearLyricsCache: () => Promise<number>

  // Local library / playlists / queue
  importLocalFiles: () => Promise<void>
  importLocalFolder: () => Promise<void>
  rescanLocalFolders: () => Promise<void>
  removeLocalTrack: (id: string) => void
  createPlaylist: (name: string, description?: string) => void
  deletePlaylist: (id: string) => void
  addTrackToPlaylist: (playlistId: string, trackId: string) => void
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void
  addToQueue: (track: Track) => void
  removeFromQueue: (index: number) => void
  moveQueueItem: (from: number, to: number) => void
  clearQueue: () => void
  setBanner: (msg: string | null) => void
  getEffectiveOffsetMs: () => number
}

export const useAuraStore = create<AuraStore>((set, get) => {
  const pushFloating = () => {
    if (!window.aura?.floating) return
    const s = get()
    if (!s.floatingOpen) return
    window.aura.floating.pushState({
      track: s.activeTrack,
      isPlaying: s.isPlaying,
      positionMs: s.positionMs,
      durationMs: s.durationMs,
      playbackRate: s.playbackRate,
      capturedAtMs: s.capturedAtMs,
      lyrics: s.lyrics,
      palette: s.palette,
      syncOffsetMs: s.getEffectiveOffsetMs(),
      style: s.settings.lyricStyle,
      font: s.settings.lyricFont,
      fontWeight: s.settings.lyricFontWeight,
      letterSpacing: s.settings.lyricLetterSpacing,
      lineHeight: s.settings.lyricLineHeight,
      opacity: s.settings.floatingOpacity,
      alwaysOnTop: s.settings.floatingAlwaysOnTop,
      clickThrough: s.settings.floatingClickThrough,
      showArtwork: s.settings.floatingShowArtwork
    })
  }

  const recordRecent = (track: Track) => {
    const s = get()
    const next = dedupeRecentItems([{ track, playedAt: Date.now() }, ...s.recent], 50)
    set({ recent: next })
    window.aura?.store.saveRecent(next).catch(() => {})
  }

  const persistLastPlayback = (immediate = false) => {
    if (!window.aura?.store?.saveLastPlayback) return
    const s = get()
    if (!s.activeTrack || s.activeTrack.isDemo) return
    const rawPos = Number.isFinite(s.positionMs) ? Math.max(0, s.positionMs) : 0
    const dur = Number.isFinite(s.durationMs) ? Math.max(0, s.durationMs) : 0
    const pos = dur > 0 ? Math.min(dur, rawPos) : rawPos
    const payload = {
      track: s.activeTrack,
      positionMs: Math.round(pos),
      durationMs: Math.round(dur),
      savedAt: Date.now()
    }
    const now = Date.now()
    if (immediate) {
      if (savePlaybackTimer) {
        clearTimeout(savePlaybackTimer)
        savePlaybackTimer = null
      }
      lastSavedPlaybackAt = now
      window.aura.store.saveLastPlayback(payload).catch(() => {})
      return
    }
    if (now - lastSavedPlaybackAt < 4000) return
    lastSavedPlaybackAt = now
    window.aura.store.saveLastPlayback(payload).catch(() => {})
  }

  const loadTrackAssets = async (track: Track, forceLyrics = false, clearPrevious = false) => {
    const reqId = ++lyricsRequestId
    const palReqId = ++paletteRequestId
    lyricsRequestedForDurationMs = track.durationMs > 0 ? track.durationMs : 0
    if (clearPrevious) {
      set({ lyrics: null, lyricsLoading: true, lyricsError: null })
    } else {
      set({ lyricsLoading: true, lyricsError: null })
    }

    // Palette extraction in parallel (guarded against stale async resolutions)
    extractPaletteFromArtwork(track.artworkUrl)
      .then((palette) => {
        if (palReqId !== paletteRequestId) return
        if (get().activeTrack?.id === track.id) {
          set({ palette })
          pushFloating()
        }
      })
      .catch(() => {})

    try {
      const doc = await fetchLyricsForTrack(track, { forceRefresh: forceLyrics })
      if (reqId !== lyricsRequestId) return
      set({ lyrics: doc, lyricsLoading: false, lyricsError: null })
      pushFloating()
    } catch {
      if (reqId !== lyricsRequestId) return
      set({ lyrics: null, lyricsLoading: false, lyricsError: 'Could not reach lyrics provider.' })
      pushFloating()
    }
  }

  const handleIncomingLiveState = (live: PlaybackState) => {
    const s = get()
    set({
      sessions: live.sessions,
      bridgeAvailable: live.bridgeAvailable,
      bridgeError: live.bridgeError,
      companionOpen: live.companionOpen,
      companionService: live.companionService
    })

    // Auto-switch from idle local mode to live playback when something actively plays
    if (live.track && live.isPlaying && s.playbackMode === 'local' && !localAudio.isPlaying()) {
      localAudio.stop()
      set({ playbackMode: 'live' })
    }

    const currentMode = get().playbackMode
    if (currentMode !== 'live') return

    const prevTrack = get().activeTrack
    const nextTrack = live.track
    const exactIdChanged = (nextTrack?.id ?? null) !== (prevTrack?.id ?? null)
    const sameCanonical = Boolean(prevTrack && nextTrack && isSameCanonicalTrack(prevTrack, nextTrack))
    // Treat cross-source handoff (e.g. companion <-> gsmtc) for the same song as the same track,
    // while allowing distinct companion videoIds or distinct songs to trigger a full transition.
    const isCrossSourceSameSong = Boolean(
      exactIdChanged &&
        prevTrack &&
        nextTrack &&
        prevTrack.source !== nextTrack.source &&
        sameCanonical
    )
    const trackChanged = exactIdChanged && !isCrossSourceSameSong

    if (trackChanged) {
      if (nextTrack) {
        const now = Date.now()
        const prevPos = get().positionMs
        const prevDur = get().durationMs
        const incomingDur = live.durationMs || nextTrack.durationMs || 0
        const staleFromEnd =
          incomingDur <= 0 ||
          live.positionMs < 0 ||
          live.positionMs >= incomingDur - 500
        const staleCarryover =
          prevTrack !== null &&
          ((prevPos > 5000 && Math.abs(live.positionMs - prevPos) < 12_000) ||
            (prevDur > 0 && live.positionMs > 5000 && Math.abs(live.positionMs - prevDur) < 12_000))
        const stalePosition = staleFromEnd || staleCarryover
        const nextPos = stalePosition ? 0 : live.positionMs

        if (stalePosition && prevTrack !== null) {
          awaitingFreshTimeline = true
          prevPosBeforeChangeMs = prevPos
          prevDurBeforeChangeMs = prevDur
          trackChangedAtMs = now
        } else {
          awaitingFreshTimeline = false
        }

        const normalizedTrack: Track = {
          ...nextTrack,
          durationMs: incomingDur
        }
        set({
          activeTrack: normalizedTrack,
          isPlaying: live.isPlaying,
          positionMs: nextPos,
          durationMs: incomingDur,
          playbackRate: live.playbackRate || 1,
          capturedAtMs: nextPos === 0 ? now : (live.capturedAtMs || now),
          sourceKind: live.sourceKind,
          activeAppId: live.activeAppId,
          controls: live.controls,
          lyrics: null,
          lyricsLoading: true,
          lyricsError: null
        })
        recordRecent(normalizedTrack)
        persistLastPlayback(true)
        void loadTrackAssets(normalizedTrack, false, true)
      } else {
        lyricsRequestId++
        paletteRequestId++
        lyricsRequestedForDurationMs = 0
        awaitingFreshTimeline = false
        set({
          activeTrack: null,
          isPlaying: false,
          positionMs: 0,
          durationMs: 0,
          playbackRate: 1,
          capturedAtMs: Date.now(),
          sourceKind: live.sourceKind,
          activeAppId: live.activeAppId,
          controls: live.controls,
          lyrics: null,
          lyricsLoading: false,
          lyricsError: null,
          palette: DEFAULT_PALETTE
        })
      }
      pushFloating()
      return
    }

    if (nextTrack && prevTrack) {
      const now = Date.now()
      const mergedDur = live.durationMs > 0 ? live.durationMs : (nextTrack.durationMs > 0 ? nextTrack.durationMs : get().durationMs)
      const mergedArtwork = nextTrack.artworkUrl || prevTrack.artworkUrl
      const artworkChanged = Boolean(mergedArtwork && mergedArtwork !== prevTrack.artworkUrl)
      const mergedTrack: Track = {
        ...nextTrack,
        album: nextTrack.album || prevTrack.album,
        artworkUrl: mergedArtwork,
        durationMs: mergedDur
      }

      let nextPos = live.positionMs
      let nextCapturedAt = live.capturedAtMs || now
      if (awaitingFreshTimeline) {
        const timelineIsFresh =
          live.positionMs < 10_000 ||
          live.positionMs < prevPosBeforeChangeMs - 15_000 ||
          now - trackChangedAtMs > 8_000
        if (timelineIsFresh) {
          awaitingFreshTimeline = false
        } else {
          // Hold the smooth local clock advancing from 0:00 while ignoring stale carryover ticks
          nextPos = get().positionMs
          nextCapturedAt = get().capturedAtMs
        }
      }

      set({
        activeTrack: mergedTrack,
        isPlaying: live.isPlaying,
        positionMs: nextPos,
        durationMs: mergedDur,
        playbackRate: live.playbackRate || 1,
        capturedAtMs: nextCapturedAt,
        sourceKind: live.sourceKind,
        activeAppId: live.activeAppId,
        controls: live.controls
      })

      if (artworkChanged) {
        const palReqId = ++paletteRequestId
        persistLastPlayback(true)
        extractPaletteFromArtwork(mergedTrack.artworkUrl)
          .then((palette) => {
            if (palReqId !== paletteRequestId) return
            if (get().activeTrack?.id === mergedTrack.id) {
              set({ palette })
              pushFloating()
            }
          })
          .catch(() => {})
      } else {
        persistLastPlayback(!live.isPlaying)
      }

      // If lyrics were initially requested before YT Music resolved the real duration,
      // refresh once with the accurate duration so autoplay tracks stay properly matched.
      if (lyricsRequestedForDurationMs === 0 && mergedDur > 5000 && !get().lyricsLoading) {
        void loadTrackAssets(mergedTrack, false, false)
      }
    }

    pushFloating()
  }

  return {
    initialized: false,
    route: 'home',
    maximized: false,
    fullscreen: false,
    windowFocused: true,
    floatingOpen: false,
    companionOpen: false,
    companionService: 'ytmusic',
    spotifyStatus: {
      configured: false,
      connected: false,
      connecting: false,
      clientId: '',
      redirectUri: 'http://127.0.0.1:43821/callback',
      displayName: null,
      product: null,
      deviceName: null,
      encryptionAvailable: false,
      lastError: null
    },

    playbackMode: 'live',
    activeTrack: null,
    isPlaying: false,
    positionMs: 0,
    durationMs: 0,
    playbackRate: 1,
    capturedAtMs: Date.now(),
    sourceKind: 'none',
    activeAppId: null,
    sessions: [],
    controls: {
      canPlay: true,
      canPause: true,
      canNext: true,
      canPrev: true,
      canSeek: true
    },
    bridgeAvailable: false,
    bridgeError: null,
    statusBanner: null,

    lyrics: null,
    lyricsLoading: false,
    lyricsError: null,

    palette: DEFAULT_PALETTE,
    settings: DEFAULT_SETTINGS,
    offsetsByTrackKey: {},

    localTracks: [],
    playlists: [],
    recent: [],
    queue: [],

    init: async () => {
      if (get().initialized) return
      set({ initialized: true })

      localAudio.bind({
        onTimeUpdate: (pos, dur, playing) => {
          const s = get()
          if (s.playbackMode !== 'local') return
          set({
            positionMs: pos,
            durationMs: dur || s.durationMs,
            isPlaying: playing,
            capturedAtMs: Date.now()
          })
          if (dur > 0 && s.activeTrack && !s.activeTrack.durationMs) {
            const updated = { ...s.activeTrack, durationMs: dur }
            set({ activeTrack: updated })
          }
          persistLastPlayback(!playing)
          pushFloating()
        },
        onEnded: () => {
          const s = get()
          if (s.playbackMode === 'local') {
            s.nextTrack()
          }
        },
        onError: (msg) => set({ statusBanner: msg })
      })

      let restoredLast: { track: Track; positionMs: number; durationMs: number; savedAt: number } | null = null

      if (window.aura) {
        try {
          const persisted = await window.aura.store.load()
          set({
            settings: { ...DEFAULT_SETTINGS, ...persisted.settings },
            playlists: persisted.playlists,
            recent: persisted.recent,
            localTracks: persisted.localTracks,
            offsetsByTrackKey: persisted.offsetsByTrackKey,
            companionService: persisted.settings.lastCompanionService || 'ytmusic'
          })
          localAudio.setVolume(persisted.settings.volume)
          if (persisted.lastPlayback?.track && !persisted.lastPlayback.track.isDemo) {
            restoredLast = persisted.lastPlayback
          }
        } catch {
          // keep defaults
        }

        // Persist last playback position reliably when closing window
        window.addEventListener('beforeunload', () => persistLastPlayback(true))

        const [maximized, fullscreen, floatingOpen, live] = await Promise.all([
          window.aura.window.isMaximized(),
          window.aura.window.isFullscreen(),
          window.aura.floating.isOpen(),
          window.aura.media.getState()
        ])

        set({
          maximized,
          fullscreen,
          floatingOpen,
          sessions: live.sessions,
          bridgeAvailable: live.bridgeAvailable,
          bridgeError: live.bridgeError,
          companionOpen: live.companionOpen,
          companionService: live.companionService
        })

        // Subscribe to live events
        window.aura.window.onStateChange((st) => {
          set({ maximized: st.maximized, fullscreen: st.fullscreen, windowFocused: st.focused })
        })
        window.aura.media.onUpdate(handleIncomingLiveState)
        window.aura.companion.onStateChange((info) => {
          set({ companionOpen: info.open, companionService: info.service })
        })
        if (window.aura.spotify) {
          window.aura.spotify.getStatus().then((st) => set({ spotifyStatus: st })).catch(() => {})
          window.aura.spotify.onStatusChange((st) => set({ spotifyStatus: st }))
        }
        window.aura.floating.onOpenChange((open) => {
          set({ floatingOpen: open })
          if (open) pushFloating()
        })
        window.aura.floating.onRemoteCommand((cmd) => {
          const s = get()
          if (cmd.type === 'toggle') s.togglePlayPause()
          else if (cmd.type === 'next') s.nextTrack()
          else if (cmd.type === 'prev') s.prevTrack()
          else if (cmd.type === 'set-click-through') s.updateSettings({ floatingClickThrough: Boolean(cmd.value) })
          else if (cmd.type === 'set-opacity' && typeof cmd.value === 'number') {
            s.updateSettings({ floatingOpacity: Math.max(0.2, Math.min(1, cmd.value)) })
          }
        })
        window.aura.system.onGlobalShortcut((action) => {
          const s = get()
          if (action === 'toggle') s.togglePlayPause()
          else if (action === 'next') s.nextTrack()
          else if (action === 'prev') s.prevTrack()
          else if (action === 'fullscreen') s.setFullscreen(!s.fullscreen)
        })

        // If real media is already active on startup, adopt it immediately
        if (live.track) {
          set({ playbackMode: 'live' })
          handleIncomingLiveState(live)
          return
        }
      }

      // Restore last played track in a paused state ready to resume (NO auto-demo startup)
      if (restoredLast) {
        const t = restoredLast.track
        const safeDur = Number.isFinite(restoredLast.durationMs) && restoredLast.durationMs > 0 ? restoredLast.durationMs : t.durationMs || 0
        const safePos =
          Number.isFinite(restoredLast.positionMs) && restoredLast.positionMs > 0
            ? safeDur > 0
              ? Math.min(safeDur, restoredLast.positionMs)
              : restoredLast.positionMs
            : 0
        const isLocal = t.source === 'local' && Boolean(t.filePath)
        set({
          playbackMode: isLocal ? 'local' : 'live',
          activeTrack: t,
          sourceKind: isLocal ? 'local' : t.source,
          isPlaying: false,
          positionMs: safePos,
          durationMs: safeDur,
          capturedAtMs: Date.now()
        })
        await loadTrackAssets(t)
      }
    },

    setRoute: (route) => set({ route }),

    updateSettings: (patch) => {
      const next = { ...get().settings, ...patch }
      set({ settings: next })

      if (typeof patch.volume === 'number') {
        const clamped = Math.max(0, Math.min(1, Number.isFinite(patch.volume) ? patch.volume : 0.82))
        next.volume = clamped
        localAudio.setVolume(clamped)
        if (setRemoteVolumeTimer) clearTimeout(setRemoteVolumeTimer)
        const src = get().sourceKind
        const delay = src === 'spotify' ? 160 : 0
        if (delay === 0) {
          window.aura?.media.setVolume(clamped).catch(() => {})
        } else {
          setRemoteVolumeTimer = setTimeout(() => {
            window.aura?.media.setVolume(clamped).catch(() => {})
          }, delay)
        }
      }

      if (
        patch.floatingAlwaysOnTop !== undefined ||
        patch.floatingClickThrough !== undefined ||
        patch.floatingWidth !== undefined ||
        patch.floatingHeight !== undefined
      ) {
        window.aura?.floating.setOptions({
          alwaysOnTop: next.floatingAlwaysOnTop,
          clickThrough: next.floatingClickThrough,
          width: next.floatingWidth,
          height: next.floatingHeight
        })
      }

      if (saveSettingsTimer) clearTimeout(saveSettingsTimer)
      saveSettingsTimer = setTimeout(() => {
        window.aura?.store.saveSettings(next).catch(() => {})
      }, 220)
      pushFloating()
    },

    applyAppearancePreset: (preset) => {
      const target = APPEARANCE_PRESETS[preset]
      if (!target) return
      get().updateSettings({ ...target.values, appearancePreset: preset })
    },

    resetSettings: () => {
      set({ settings: { ...DEFAULT_SETTINGS } })
      localAudio.setVolume(DEFAULT_SETTINGS.volume)
      window.aura?.store.saveSettings(DEFAULT_SETTINGS).catch(() => {})
      pushFloating()
    },

    setFullscreen: async (enabled) => {
      set({ fullscreen: enabled })
      if (window.aura?.window) {
        const res = await window.aura.window.setFullscreen(enabled)
        set({ fullscreen: res })
      }
    },

    toggleFloating: async () => {
      if (!window.aura?.floating) return
      const open = await window.aura.floating.toggle()
      set({ floatingOpen: open })
      if (open) pushFloating()
    },

      openCompanion: async (service, searchQuery) => {
      const safeService: CompanionService = service === 'youtube' ? 'youtube' : 'ytmusic'
      get().updateSettings({ lastCompanionService: safeService })
      set({ companionService: safeService })
      try {
        await window.aura?.companion.open(safeService, searchQuery)
        set({
          statusBanner: `Opened ${safeService === 'ytmusic' ? 'YouTube Music' : 'YouTube'} companion window. Sign in directly and press play.`
        })
      } catch {
        set({ statusBanner: 'Could not open companion window.' })
      }
    },

    closeCompanion: async () => {
      await window.aura?.companion.close()
      set({ companionOpen: false })
    },

    selectGsmtcSession: async (appId) => {
      get().updateSettings({ preferredGsmtcAppId: appId })
      localAudio.stop()
      set({ playbackMode: 'live' })
      await window.aura?.media.selectSession(appId)
      const live = await window.aura?.media.getState()
      if (live) handleIncomingLiveState(live)
    },

    setSpotifyClientId: async (clientId) => {
      if (!window.aura?.spotify) return
      const status = await window.aura.spotify.setClientId(clientId)
      set({ spotifyStatus: status })
      get().updateSettings({ spotifyClientId: status.clientId })
    },

    loginSpotify: async (clientId) => {
      if (!window.aura?.spotify) return
      const res = await window.aura.spotify.login(clientId)
      set({ spotifyStatus: res.status })
      if (res.ok) {
        set({
          playbackMode: 'live',
          statusBanner: `Connected Spotify${res.status.displayName ? ` as ${res.status.displayName}` : ''}. Start playback on any Spotify device.`
        })
      } else if (res.error) {
        set({ statusBanner: res.error })
      }
    },

    logoutSpotify: async () => {
      if (!window.aura?.spotify) return
      const status = await window.aura.spotify.logout()
      set({ spotifyStatus: status, statusBanner: 'Disconnected Spotify account.' })
    },

    togglePlayPause: async () => {
      const s = get()
      if (s.playbackMode === 'live') {
        const ok = await window.aura?.media.command('toggle')
        if (!ok && s.activeTrack && !s.isPlaying) {
          set({
            statusBanner: 'No active player detected. Start playback in Spotify Desktop, your browser, YouTube Music, or Local Library.'
          })
        }
        persistLastPlayback(true)
        return
      }
      if (s.playbackMode === 'local') {
        if (localAudio.isPlaying()) {
          localAudio.pause()
        } else if (s.activeTrack?.filePath && localAudio.getDurationMs() === 0) {
          // Restored paused local track: load file and resume from saved position
          const mediaUrl = await window.aura?.local.getMediaUrl(s.activeTrack.filePath)
          if (mediaUrl) await localAudio.loadAndPlay(mediaUrl, s.settings.volume, s.positionMs)
          else set({ statusBanner: 'Local file is missing or moved.' })
        } else {
          localAudio.play()
        }
        persistLastPlayback(true)
        return
      }
    },

    nextTrack: async () => {
      const s = get()
      if (s.playbackMode === 'live') {
        await window.aura?.media.command('next')
        return
      }
      if (s.queue.length > 0) {
        const [next, ...rest] = s.queue
        set({ queue: rest })
        await s.playTrack(next)
        return
      }
    },

    prevTrack: async () => {
      const s = get()
      if (s.positionMs > 4000) {
        await s.seekTo(0)
        return
      }
      if (s.playbackMode === 'live') {
        await window.aura?.media.command('prev')
        return
      }
    },

    seekTo: async (positionMs) => {
      const s = get()
      awaitingFreshTimeline = false
      const clamped = Math.max(0, s.durationMs > 0 ? Math.min(s.durationMs, positionMs) : positionMs)
      if (s.playbackMode === 'live') {
        set({ positionMs: clamped, capturedAtMs: Date.now() })
        await window.aura?.media.command('seek', clamped)
        persistLastPlayback(true)
        pushFloating()
        return
      }
      if (s.playbackMode === 'local') {
        localAudio.seek(clamped)
        persistLastPlayback(true)
        return
      }
      set({ positionMs: clamped, capturedAtMs: Date.now() })
      pushFloating()
    },

    playLocalTrack: async (track, replaceQueue) => {
      if (!track.filePath || !window.aura?.local) return
      awaitingFreshTimeline = false
      const mediaUrl = await window.aura.local.getMediaUrl(track.filePath)
      if (!mediaUrl) {
        set({ statusBanner: 'Could not open local audio file.' })
        return
      }
      const nextQueue = replaceQueue ? replaceQueue.filter((t) => t.id !== track.id) : get().queue
      set({
        playbackMode: 'local',
        activeTrack: track,
        sourceKind: 'local',
        isPlaying: true,
        positionMs: 0,
        durationMs: track.durationMs || 0,
        capturedAtMs: Date.now(),
        queue: nextQueue,
        lyrics: null,
        lyricsLoading: true,
        lyricsError: null,
        controls: { canPlay: true, canPause: true, canNext: true, canPrev: true, canSeek: true }
      })
      recordRecent(track)
      persistLastPlayback(true)
      await localAudio.loadAndPlay(mediaUrl, get().settings.volume)
      await loadTrackAssets(track, false, true)
    },

    playTrack: async (track) => {
      if (track.source === 'local') return get().playLocalTrack(track)
      // External track reference -> open in companion YT Music search
      await get().openCompanion(get().settings.lastCompanionService || 'ytmusic', `${track.artist} ${track.title}`.trim())
    },

    returnToLiveMode: async () => {
      localAudio.stop()
      set({ playbackMode: 'live' })
      if (window.aura?.media) {
        const live = await window.aura.media.getState()
        handleIncomingLiveState(live)
      }
    },

    refreshLyrics: async () => {
      const track = get().activeTrack
      if (!track) return
      await loadTrackAssets(track, true)
    },

    applyManualLyrics: async (result) => {
      const track = get().activeTrack
      if (!track) return
      const reqId = ++lyricsRequestId
      set({ lyricsLoading: true, lyricsError: null })
      try {
        const doc = await applySearchResultToTrack(track, result)
        if (reqId !== lyricsRequestId || get().activeTrack?.id !== track.id) return
        set({ lyrics: doc, lyricsLoading: false, lyricsError: null, statusBanner: `Applied lyrics for "${result.trackName}"` })
        pushFloating()
      } catch {
        if (reqId !== lyricsRequestId) return
        set({ lyricsLoading: false, lyricsError: 'Could not apply selected lyrics.' })
      }
    },

    getEffectiveOffsetMs: () => {
      const s = get()
      if (!s.activeTrack) return s.settings.syncOffsetMs
      const key = buildTrackLyricsKey(s.activeTrack)
      return (s.offsetsByTrackKey[key] ?? 0) + s.settings.syncOffsetMs
    },

    nudgeSyncOffset: (deltaMs) => {
      const s = get()
      if (!s.activeTrack) {
        s.updateSettings({ syncOffsetMs: Math.max(-5000, Math.min(5000, s.settings.syncOffsetMs + deltaMs)) })
        return
      }
      const key = buildTrackLyricsKey(s.activeTrack)
      const next = Math.max(-10000, Math.min(10000, (s.offsetsByTrackKey[key] ?? 0) + deltaMs))
      set({ offsetsByTrackKey: { ...s.offsetsByTrackKey, [key]: next } })
      window.aura?.store.saveOffset(key, next).catch(() => {})
      pushFloating()
    },

    setSyncOffsetForCurrent: (offsetMs) => {
      const s = get()
      if (!s.activeTrack) {
        s.updateSettings({ syncOffsetMs: offsetMs })
        return
      }
      const key = buildTrackLyricsKey(s.activeTrack)
      set({ offsetsByTrackKey: { ...s.offsetsByTrackKey, [key]: offsetMs } })
      window.aura?.store.saveOffset(key, offsetMs).catch(() => {})
      pushFloating()
    },

    clearLyricsCache: async () => {
      if (!window.aura?.lyrics) return 0
      const removed = await window.aura.lyrics.clearCache()
      set({ statusBanner: `Cleared ${removed} cached lyric entries.` })
      return removed
    },

    importLocalFiles: async () => {
      if (!window.aura?.local) return
      const added = await window.aura.local.pickFiles()
      if (added.length === 0) return
      const map = new Map(get().localTracks.map((t) => [t.id, t]))
      for (const t of added) map.set(t.id, t)
      const merged = [...map.values()]
      set({ localTracks: merged, statusBanner: `Added ${added.length} track(s) to Local Library.` })
      await window.aura.store.saveLocalTracks(merged)
    },

    importLocalFolder: async () => {
      if (!window.aura?.local) return
      const res = await window.aura.local.pickFolder()
      if (!res) return
      const folders = [...new Set([...get().settings.localFolders, res.folder])]
      get().updateSettings({ localFolders: folders })
      const map = new Map(get().localTracks.map((t) => [t.id, t]))
      for (const t of res.tracks) map.set(t.id, t)
      const merged = [...map.values()]
      set({ localTracks: merged, statusBanner: `Scanned ${res.tracks.length} track(s) from folder.` })
      await window.aura.store.saveLocalTracks(merged)
    },

    rescanLocalFolders: async () => {
      if (!window.aura?.local) return
      const folders = get().settings.localFolders
      if (folders.length === 0) return
      const scanned = await window.aura.local.scanFolders(folders)
      const map = new Map(get().localTracks.map((t) => [t.id, t]))
      for (const t of scanned) map.set(t.id, t)
      const merged = [...map.values()]
      set({ localTracks: merged, statusBanner: `Rescanned ${scanned.length} local tracks.` })
      await window.aura.store.saveLocalTracks(merged)
    },

    removeLocalTrack: (id) => {
      const next = get().localTracks.filter((t) => t.id !== id)
      set({ localTracks: next })
      window.aura?.store.saveLocalTracks(next).catch(() => {})
    },

    createPlaylist: (name, description = '') => {
      const trimmed = name.trim()
      if (!trimmed) return
      const pl: Playlist = {
        id: `pl-${Date.now()}`,
        name: trimmed,
        description: description.trim(),
        trackIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
      const next = [pl, ...get().playlists]
      set({ playlists: next })
      window.aura?.store.savePlaylists(next).catch(() => {})
    },

    deletePlaylist: (id) => {
      const next = get().playlists.filter((p) => p.id !== id)
      set({ playlists: next })
      window.aura?.store.savePlaylists(next).catch(() => {})
    },

    addTrackToPlaylist: (playlistId, trackId) => {
      const next = get().playlists.map((p) =>
        p.id === playlistId && !p.trackIds.includes(trackId)
          ? { ...p, trackIds: [...p.trackIds, trackId], updatedAt: Date.now() }
          : p
      )
      set({ playlists: next })
      window.aura?.store.savePlaylists(next).catch(() => {})
    },

    removeTrackFromPlaylist: (playlistId, trackId) => {
      const next = get().playlists.map((p) =>
        p.id === playlistId
          ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId), updatedAt: Date.now() }
          : p
      )
      set({ playlists: next })
      window.aura?.store.savePlaylists(next).catch(() => {})
    },

    addToQueue: (track) => {
      set({ queue: [...get().queue, track], statusBanner: `Queued "${track.title}"` })
    },

    removeFromQueue: (index) => {
      set({ queue: get().queue.filter((_, i) => i !== index) })
    },

    moveQueueItem: (from, to) => {
      const arr = [...get().queue]
      if (from < 0 || to < 0 || from >= arr.length || to >= arr.length) return
      const [item] = arr.splice(from, 1)
      arr.splice(to, 0, item)
      set({ queue: arr })
    },

    clearQueue: () => set({ queue: [] }),

    setBanner: (msg) => set({ statusBanner: msg })
  }
})
