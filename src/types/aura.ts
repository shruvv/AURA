export type LyricStyle =
  | 'word-flow'
  | 'pulse'
  | 'dreamscape'
  | 'drift'
  | 'halo'
  | 'kinetic'
  | 'neon'
  | 'scroll'
  | 'minimal'

export type MusicSourceKind = 'auto' | 'gsmtc' | 'companion' | 'spotify' | 'local' | 'demo'

export type CompanionService = 'ytmusic' | 'youtube'

export type VisualMode = 'lyrics' | 'ambient'

export type AppMode = 'standard' | 'minimal'

export type AppearancePresetId = 'subtle' | 'balanced' | 'artwork-focused' | 'immersive' | 'custom'

export type NavRoute =
  | 'home'
  | 'now-playing'
  | 'search'
  | 'library'
  | 'playlists'
  | 'visual-modes'
  | 'recent'
  | 'queue'
  | 'settings'

export type PlaybackStatus = 'Playing' | 'Paused' | 'Stopped' | 'Closed' | 'Changing' | 'Opened'

export interface Track {
  id: string
  title: string
  artist: string
  album: string
  durationMs: number
  artworkUrl: string | null
  source: 'gsmtc' | 'companion' | 'spotify' | 'local' | 'demo'
  appId?: string
  filePath?: string
  isDemo?: boolean
  addedAt?: number
}

export interface MediaSessionInfo {
  appId: string
  label: string
  status: string
}

export interface PlaybackState {
  track: Track | null
  isPlaying: boolean
  status: PlaybackStatus
  positionMs: number
  durationMs: number
  playbackRate: number
  capturedAtMs: number
  sourceKind: 'gsmtc' | 'companion' | 'spotify' | 'local' | 'demo' | 'none'
  activeAppId: string | null
  sessions: MediaSessionInfo[]
  controls: {
    canPlay: boolean
    canPause: boolean
    canNext: boolean
    canPrev: boolean
    canSeek: boolean
    canVolume?: boolean
  }
  bridgeAvailable: boolean
  bridgeError: string | null
  companionOpen: boolean
  companionService: CompanionService
}

export interface LyricWord {
  text: string
  startMs: number
  endMs: number
}

export interface LyricLine {
  id: string
  text: string
  startMs: number
  endMs: number
  words?: LyricWord[]
}

export interface LyricsDocument {
  key: string
  trackTitle: string
  artistName: string
  albumName: string
  durationMs: number
  source: 'lrclib-word' | 'lrclib-lrc' | 'lrclib-plain' | 'demo' | 'cache' | 'none'
  synced: boolean
  hasWordSync: boolean
  instrumental: boolean
  lines: LyricLine[]
  plainText: string | null
  confidence: number
  fetchedAt: number
}

export interface LyricsSearchResult {
  id: number
  trackName: string
  artistName: string
  albumName: string
  duration: number
  instrumental: boolean
  hasWordSync?: boolean
  syncedLyrics: string | null
  plainLyrics: string | null
  lyricsfile?: string | null
}

export interface AmbientPalette {
  dominant: string
  secondary: string
  tertiary: string
  accent: string
  highlight: string
  deep: string
  surface: string
  rgb: {
    dominant: [number, number, number]
    secondary: [number, number, number]
    tertiary: [number, number, number]
    accent: [number, number, number]
    highlight: [number, number, number]
    deep: [number, number, number]
  }
}

export interface Playlist {
  id: string
  name: string
  description: string
  trackIds: string[]
  createdAt: number
  updatedAt: number
}

export interface RecentItem {
  track: Track
  playedAt: number
}

export type LyricFontOption =
  | 'instrument-serif'
  | 'cormorant-garamond'
  | 'inter'
  | 'plus-jakarta'
  | 'dm-sans'
  | 'georgia'
  | 'jetbrains-mono'

export interface LyricFontMeta {
  id: LyricFontOption
  label: string
  category: string
  cssFamily: string
}

export const LYRIC_FONT_CATALOG: LyricFontMeta[] = [
  { id: 'inter', label: 'Inter', category: 'Modern Sans', cssFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" },
  { id: 'plus-jakarta', label: 'Plus Jakarta Sans', category: 'Geometric Sans', cssFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" },
  { id: 'instrument-serif', label: 'Instrument Serif', category: 'Elegant Serif', cssFamily: "'Instrument Serif', Georgia, serif" },
  { id: 'dm-sans', label: 'DM Sans', category: 'Minimalist', cssFamily: "'DM Sans', 'Inter', sans-serif" },
  { id: 'cormorant-garamond', label: 'Cormorant Garamond', category: 'Editorial', cssFamily: "'Cormorant Garamond', Georgia, serif" },
  { id: 'georgia', label: 'Georgia', category: 'Classic Serif', cssFamily: "Georgia, 'Times New Roman', serif" },
  { id: 'jetbrains-mono', label: 'JetBrains Mono', category: 'Monospace', cssFamily: "'JetBrains Mono', Consolas, monospace" }
]

export type LyricAlignment = 'center' | 'left'

export interface AppearancePresetValues {
  bgArtworkVisible: boolean
  bgArtworkOpacity: number
  artworkBlur: number
  bgArtworkScale: number
  backgroundIntensity: number
  bgDarkness: number
  bgGradientOverlay: number
  edgeGlowIntensity: number
}

export const APPEARANCE_PRESETS: Record<Exclude<AppearancePresetId, 'custom'>, { label: string; desc: string; values: AppearancePresetValues }> = {
  subtle: {
    label: 'Subtle',
    desc: 'Quiet charcoal canvas with soft, restrained colour wash.',
    values: {
      bgArtworkVisible: true,
      bgArtworkOpacity: 0.24,
      artworkBlur: 92,
      bgArtworkScale: 1.12,
      backgroundIntensity: 0.42,
      bgDarkness: 0.78,
      bgGradientOverlay: 0.35,
      edgeGlowIntensity: 0.32
    }
  },
  balanced: {
    label: 'Balanced',
    desc: 'Signature AURA depth with clear contrast for lyrics.',
    values: {
      bgArtworkVisible: true,
      bgArtworkOpacity: 0.48,
      artworkBlur: 68,
      bgArtworkScale: 1.14,
      backgroundIntensity: 0.78,
      bgDarkness: 0.58,
      bgGradientOverlay: 0.62,
      edgeGlowIntensity: 0.72
    }
  },
  'artwork-focused': {
    label: 'Artwork Focused',
    desc: 'Crisper, prominent album art bleeding across the stage.',
    values: {
      bgArtworkVisible: true,
      bgArtworkOpacity: 0.74,
      artworkBlur: 34,
      bgArtworkScale: 1.06,
      backgroundIntensity: 0.88,
      bgDarkness: 0.42,
      bgGradientOverlay: 0.48,
      edgeGlowIntensity: 0.66
    }
  },
  immersive: {
    label: 'Immersive',
    desc: 'Full luminous aura and vivid edge glow for cinema mode.',
    values: {
      bgArtworkVisible: true,
      bgArtworkOpacity: 0.68,
      artworkBlur: 54,
      bgArtworkScale: 1.24,
      backgroundIntensity: 1.0,
      bgDarkness: 0.34,
      bgGradientOverlay: 0.88,
      edgeGlowIntensity: 0.96
    }
  }
}

export type FxPresetId = 'subtle' | 'balanced' | 'immersive' | 'custom'

export interface FxPresetValues {
  reactiveEnabled: boolean
  reactiveIntensity: number
  reactiveEdgeBeat: boolean
  artwork3dEnabled: boolean
  artwork3dIntensity: number
  artwork3dFloat: boolean
  artwork3dGloss: boolean
}

export const FX_PRESETS: Record<Exclude<FxPresetId, 'custom'>, { label: string; desc: string; values: FxPresetValues }> = {
  subtle: {
    label: 'Subtle',
    desc: 'Barely noticeable breathing glow and gentle tilt.',
    values: {
      reactiveEnabled: true,
      reactiveIntensity: 0.3,
      reactiveEdgeBeat: false,
      artwork3dEnabled: true,
      artwork3dIntensity: 0.32,
      artwork3dFloat: true,
      artwork3dGloss: false
    }
  },
  balanced: {
    label: 'Balanced',
    desc: 'Moderate bass-reactive aura and smooth 3D depth.',
    values: {
      reactiveEnabled: true,
      reactiveIntensity: 0.62,
      reactiveEdgeBeat: true,
      artwork3dEnabled: true,
      artwork3dIntensity: 0.6,
      artwork3dFloat: true,
      artwork3dGloss: true
    }
  },
  immersive: {
    label: 'Immersive',
    desc: 'Richer beat response, edge pulse, and tactile parallax.',
    values: {
      reactiveEnabled: true,
      reactiveIntensity: 0.92,
      reactiveEdgeBeat: true,
      artwork3dEnabled: true,
      artwork3dIntensity: 0.9,
      artwork3dFloat: true,
      artwork3dGloss: true
    }
  }
}

export interface AuraSettings {
  appMode: AppMode
  visualMode: VisualMode
  lyricStyle: LyricStyle
  lyricFont: LyricFontOption
  lyricFontSize: number // multiplier 0.7 - 1.5
  lyricFontWeight: number // 300 - 700
  lyricLetterSpacing: number // em -0.04 to 0.14
  lyricLineHeight: number // 0.95 - 1.6
  lyricAlignment: LyricAlignment
  appearancePreset: AppearancePresetId
  bgArtworkVisible: boolean
  bgArtworkOpacity: number // 0 - 1
  bgArtworkScale: number // 1 - 1.5
  bgDarkness: number // 0 - 0.95
  bgGradientOverlay: number // 0 - 1
  backgroundIntensity: number // 0 - 1
  artworkBlur: number // px 10 - 120
  edgeGlowEnabled: boolean
  edgeGlowIntensity: number // 0 - 1
  edgeGlowThickness: number // px 18 - 120
  edgeGlowPulse: boolean
  fxPreset: FxPresetId
  reactiveEnabled: boolean
  reactiveIntensity: number // 0 - 1
  reactiveEdgeBeat: boolean
  artwork3dEnabled: boolean
  artwork3dIntensity: number // 0 - 1
  artwork3dFloat: boolean
  artwork3dGloss: boolean
  particlesEnabled: boolean
  animationSpeed: number // 0.5 - 2
  fullscreenAutoHideSeconds: number // 2 - 15
  fullscreenShowArtwork: boolean
  syncOffsetMs: number // -5000 to +5000
  preferredSource: MusicSourceKind
  preferredGsmtcAppId: string | null
  spotifyClientId: string
  floatingAlwaysOnTop: boolean
  floatingClickThrough: boolean
  floatingOpacity: number // 0.2 - 1
  floatingShowArtwork: boolean
  floatingWidth: number
  floatingHeight: number
  lastCompanionService: CompanionService
  localFolders: string[]
  volume: number // 0 - 1 (local playback)
  reduceMotionWhenInactive: boolean
}

export interface FloatingPayload {
  track: Track | null
  isPlaying: boolean
  positionMs: number
  durationMs: number
  playbackRate: number
  capturedAtMs: number
  lyrics: LyricsDocument | null
  palette: AmbientPalette
  syncOffsetMs: number
  style: LyricStyle
  font: LyricFontOption
  fontWeight?: number
  letterSpacing?: number
  lineHeight?: number
  opacity: number
  alwaysOnTop: boolean
  clickThrough: boolean
  showArtwork: boolean
}

export interface LastPlayback {
  track: Track
  positionMs: number
  durationMs: number
  savedAt: number
}

export interface PersistedData {
  settings: AuraSettings
  playlists: Playlist[]
  recent: RecentItem[]
  localTracks: Track[]
  offsetsByTrackKey: Record<string, number>
  lastPlayback: LastPlayback | null
}

export const DEFAULT_SETTINGS: AuraSettings = {
  appMode: 'standard',
  visualMode: 'lyrics',
  lyricStyle: 'pulse',
  lyricFont: 'plus-jakarta',
  lyricFontSize: 1.0,
  lyricFontWeight: 500,
  lyricLetterSpacing: -0.01,
  lyricLineHeight: 1.16,
  lyricAlignment: 'center',
  appearancePreset: 'balanced',
  bgArtworkVisible: true,
  bgArtworkOpacity: 0.48,
  bgArtworkScale: 1.14,
  bgDarkness: 0.58,
  bgGradientOverlay: 0.62,
  backgroundIntensity: 0.78,
  artworkBlur: 68,
  edgeGlowEnabled: true,
  edgeGlowIntensity: 0.72,
  edgeGlowThickness: 62,
  edgeGlowPulse: true,
  fxPreset: 'balanced',
  reactiveEnabled: true,
  reactiveIntensity: 0.78,
  reactiveEdgeBeat: true,
  artwork3dEnabled: true,
  artwork3dIntensity: 0.6,
  artwork3dFloat: true,
  artwork3dGloss: true,
  particlesEnabled: true,
  animationSpeed: 1.0,
  fullscreenAutoHideSeconds: 2.5,
  fullscreenShowArtwork: true,
  syncOffsetMs: 0,
  preferredSource: 'auto',
  preferredGsmtcAppId: null,
  spotifyClientId: '',
  floatingAlwaysOnTop: true,
  floatingClickThrough: false,
  floatingOpacity: 0.86,
  floatingShowArtwork: true,
  floatingWidth: 560,
  floatingHeight: 190,
  lastCompanionService: 'ytmusic',
  localFolders: [],
  volume: 0.82,
  reduceMotionWhenInactive: true
}

export const DEFAULT_PALETTE: AmbientPalette = {
  dominant: '#5d4a8a',
  secondary: '#2e4e73',
  tertiary: '#7a4267',
  accent: '#a991e8',
  highlight: '#e4dcf8',
  deep: '#0c0b12',
  surface: '#14121d',
  rgb: {
    dominant: [93, 74, 138],
    secondary: [46, 78, 115],
    tertiary: [122, 66, 103],
    accent: [169, 145, 232],
    highlight: [228, 220, 248],
    deep: [12, 11, 18]
  }
}

export interface SpotifyStatus {
  configured: boolean
  connected: boolean
  connecting: boolean
  clientId: string
  redirectUri: string
  displayName: string | null
  product: 'premium' | 'free' | 'open' | 'unknown' | null
  deviceName: string | null
  encryptionAvailable: boolean
  lastError: string | null
}

export interface AuraApi {
  window: {
    minimize: () => Promise<void>
    maximizeToggle: () => Promise<boolean>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    setFullscreen: (enabled: boolean) => Promise<boolean>
    isFullscreen: () => Promise<boolean>
    onStateChange: (cb: (state: { maximized: boolean; fullscreen: boolean; focused: boolean }) => void) => () => void
  }
  media: {
    getState: () => Promise<PlaybackState>
    command: (cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek', positionMs?: number) => Promise<boolean>
    setVolume: (volume: number) => Promise<{ ok: boolean; supported: boolean; error?: string }>
    selectSession: (appId: string | null) => Promise<void>
    onUpdate: (cb: (state: PlaybackState) => void) => () => void
  }
  companion: {
    open: (service: CompanionService, searchQuery?: string) => Promise<void>
    close: () => Promise<void>
    focus: () => Promise<void>
    command: (cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek', positionMs?: number) => Promise<boolean>
    onStateChange: (cb: (info: { open: boolean; service: CompanionService }) => void) => () => void
  }
  spotify: {
    getStatus: () => Promise<SpotifyStatus>
    setClientId: (clientId: string) => Promise<SpotifyStatus>
    login: (clientId?: string) => Promise<{ ok: boolean; error?: string; status: SpotifyStatus }>
    logout: () => Promise<SpotifyStatus>
    command: (cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek', positionMs?: number) => Promise<{ ok: boolean; error?: string }>
    onStatusChange: (cb: (status: SpotifyStatus) => void) => () => void
  }
  lyrics: {
    fetchBest: (query: {
      title: string
      artist: string
      album?: string
      durationMs?: number
      forceRefresh?: boolean
    }) => Promise<LyricsSearchResult | null>
    fetchById: (id: number) => Promise<LyricsSearchResult | null>
    search: (query: string) => Promise<LyricsSearchResult[]>
    getCache: (key: string) => Promise<LyricsDocument | null>
    setCache: (doc: LyricsDocument) => Promise<void>
    clearCache: () => Promise<number>
  }
  local: {
    pickFiles: () => Promise<Track[]>
    pickFolder: () => Promise<{ folder: string; tracks: Track[] } | null>
    scanFolders: (folders: string[]) => Promise<Track[]>
    getMediaUrl: (filePath: string) => Promise<string | null>
  }
  floating: {
    toggle: () => Promise<boolean>
    open: () => Promise<void>
    close: () => Promise<void>
    isOpen: () => Promise<boolean>
    pushState: (payload: FloatingPayload) => void
    getLatestState: () => Promise<FloatingPayload | null>
    setOptions: (opts: {
      alwaysOnTop?: boolean
      clickThrough?: boolean
      opacity?: number
      width?: number
      height?: number
    }) => Promise<void>
    onState: (cb: (payload: FloatingPayload) => void) => () => void
    onOpenChange: (cb: (open: boolean) => void) => () => void
    onRemoteCommand: (cb: (cmd: { type: 'toggle' | 'next' | 'prev' | 'close' | 'set-click-through' | 'set-opacity' | 'focus-main'; value?: number | boolean }) => void) => () => void
    sendRemoteCommand: (cmd: { type: 'toggle' | 'next' | 'prev' | 'close' | 'set-click-through' | 'set-opacity' | 'focus-main'; value?: number | boolean }) => void
  }
  store: {
    load: () => Promise<PersistedData>
    saveSettings: (settings: AuraSettings) => Promise<void>
    savePlaylists: (playlists: Playlist[]) => Promise<void>
    saveRecent: (recent: RecentItem[]) => Promise<void>
    saveLocalTracks: (tracks: Track[]) => Promise<void>
    saveOffset: (trackKey: string, offsetMs: number) => Promise<void>
    saveLastPlayback: (last: LastPlayback | null) => Promise<void>
  }
  system: {
    openExternal: (url: string) => Promise<void>
    getInfo: () => Promise<{ version: string; platform: string; userDataPath: string }>
    onGlobalShortcut: (cb: (action: 'toggle' | 'next' | 'prev' | 'floating' | 'fullscreen') => void) => () => void
  }
}

declare global {
  interface Window {
    aura: AuraApi
  }
}
