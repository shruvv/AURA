import { EventEmitter } from 'events'
import type { PlaybackState, SpotifyStatus, Track } from '../../src/types/aura'
import {
  SPOTIFY_REDIRECT_URI,
  SpotifyAuthManager,
  isValidSpotifyClientId
} from './spotifyAuth'

const SPOTIFY_API_BASE = 'https://api.spotify.com/v1'
const POLL_PLAYING_MS = 2200
const POLL_IDLE_MS = 5000

interface SpotifyImage {
  url: string
  width?: number
  height?: number
}

interface SpotifyPlaybackApiResponse {
  is_playing: boolean
  progress_ms: number | null
  timestamp: number
  device?: {
    id?: string
    name?: string
    is_active?: boolean
    is_restricted?: boolean
    supports_volume?: boolean
  }
  item?: {
    id?: string
    name?: string
    duration_ms?: number
    type?: string
    artists?: Array<{ name: string }>
    album?: {
      name?: string
      images?: SpotifyImage[]
    }
  } | null
}

interface SpotifyProfileResponse {
  display_name?: string
  id?: string
  product?: 'premium' | 'free' | 'open' | string
}

export interface SpotifyMediaUpdate {
  active: boolean
  track: Track | null
  isPlaying: boolean
  positionMs: number
  durationMs: number
  capturedAtMs: number
  playbackRate: number
  canControl: boolean
  canVolume: boolean
}

export class SpotifyConnectService extends EventEmitter {
  private auth = new SpotifyAuthManager()
  private clientId = ''
  private connecting = false
  private displayName: string | null = null
  private product: SpotifyStatus['product'] = null
  private deviceName: string | null = null
  private lastError: string | null = null
  private pollTimer: NodeJS.Timeout | null = null
  private polling = false
  private stopped = false

  public async init(savedClientId: string): Promise<void> {
    this.stopped = false
    this.clientId = (savedClientId || '').trim()
    const restored = await this.auth.loadTokens()
    if (restored) {
      if (!this.clientId && restored.clientId) {
        this.clientId = restored.clientId
      }
      await this.fetchProfile()
      this.startPolling()
    }
    this.emitStatus()
  }

  public getStatus(): SpotifyStatus {
    const tokens = this.auth.getTokens()
    return {
      configured: isValidSpotifyClientId(this.clientId),
      connected: Boolean(tokens),
      connecting: this.connecting,
      clientId: this.clientId,
      redirectUri: SPOTIFY_REDIRECT_URI,
      displayName: this.displayName,
      product: this.product,
      deviceName: this.deviceName,
      encryptionAvailable: this.auth.isEncryptionAvailable(),
      lastError: this.lastError
    }
  }

  public setClientId(clientId: string): SpotifyStatus {
    this.clientId = (clientId || '').trim()
    if (this.clientId && !isValidSpotifyClientId(this.clientId)) {
      this.lastError = 'Client ID should be the 32-character hex ID from your Spotify Developer Dashboard.'
    } else {
      this.lastError = null
    }
    this.emitStatus()
    return this.getStatus()
  }

  private emitStatus(): void {
    this.emit('status-change', this.getStatus())
  }

  public async login(overrideClientId?: string): Promise<{ ok: boolean; error?: string; status: SpotifyStatus }> {
    const targetClientId = (overrideClientId ?? this.clientId).trim()
    this.clientId = targetClientId
    this.lastError = null
    this.connecting = true
    this.emitStatus()

    try {
      await this.auth.loginWithPkce(targetClientId)
      await this.fetchProfile()
      this.startPolling()
      this.connecting = false
      this.emitStatus()
      return { ok: true, status: this.getStatus() }
    } catch (err) {
      this.connecting = false
      const message = err instanceof Error ? err.message : 'Spotify login failed.'
      this.lastError = message
      this.emitStatus()
      return { ok: false, error: message, status: this.getStatus() }
    }
  }

  public async logout(): Promise<SpotifyStatus> {
    this.stopPolling()
    await this.auth.clearTokens()
    this.displayName = null
    this.product = null
    this.deviceName = null
    this.lastError = null
    this.connecting = false
    this.emit('media-update', {
      active: false,
      track: null,
      isPlaying: false,
      positionMs: 0,
      durationMs: 0,
      capturedAtMs: Date.now(),
      playbackRate: 1,
      canControl: false,
      canVolume: false
    } satisfies SpotifyMediaUpdate)
    this.emitStatus()
    return this.getStatus()
  }

  public stop(): void {
    this.stopped = true
    this.stopPolling()
    this.auth.cancelPendingAuth()
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
  }

  private schedulePoll(delayMs: number): void {
    if (this.stopped || !this.auth.getTokens()) return
    this.stopPolling()
    this.pollTimer = setTimeout(() => {
      void this.pollOnce()
    }, delayMs)
  }

  private startPolling(): void {
    this.stopPolling()
    void this.pollOnce()
  }

  private async apiRequest(path: string, init: RequestInit = {}, retried = false): Promise<Response | null> {
    const token = await this.auth.getValidAccessToken(retried)
    if (!token) return null

    const res = await fetch(`${SPOTIFY_API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {})
      }
    })

    if (res.status === 401 && !retried) {
      return this.apiRequest(path, init, true)
    }
    return res
  }

  private async fetchProfile(): Promise<void> {
    try {
      const res = await this.apiRequest('/me')
      if (!res) return
      if (res.status === 401) {
        await this.logout()
        this.lastError = 'Spotify session expired. Please reconnect.'
        this.emitStatus()
        return
      }
      if (!res.ok) return
      const profile = (await res.json()) as SpotifyProfileResponse
      this.displayName = profile.display_name || profile.id || 'Spotify User'
      if (profile.product === 'premium' || profile.product === 'free' || profile.product === 'open') {
        this.product = profile.product
      } else {
        this.product = 'unknown'
      }
    } catch {
      // non-fatal network error
    }
  }

  private pickBestArtwork(images?: SpotifyImage[]): string | null {
    if (!images || images.length === 0) return null
    const sorted = [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))
    return sorted[0]?.url ?? null
  }

  private async pollOnce(): Promise<void> {
    if (this.polling || this.stopped || !this.auth.getTokens()) return
    this.polling = true
    let nextDelay = POLL_IDLE_MS

    try {
      const res = await this.apiRequest('/me/player?additional_types=track')
      if (!res) {
        this.lastError = 'Spotify session expired. Please sign in again.'
        this.emitStatus()
        await this.logout()
        return
      }

      if (res.status === 204) {
        this.deviceName = null
        this.emit('media-update', {
          active: false,
          track: null,
          isPlaying: false,
          positionMs: 0,
          durationMs: 0,
          capturedAtMs: Date.now(),
          playbackRate: 1,
          canControl: false,
          canVolume: false
        } satisfies SpotifyMediaUpdate)
        return
      }

      if (res.status === 401) {
        await this.logout()
        this.lastError = 'Spotify session expired. Please sign in again.'
        this.emitStatus()
        return
      }

      if (res.status === 429) {
        const retryAfter = parseInt(res.headers.get('Retry-After') || '5', 10)
        nextDelay = Math.max(5000, Math.min(30000, (Number.isFinite(retryAfter) ? retryAfter : 5) * 1000))
        return
      }

      if (!res.ok) {
        return
      }

      const data = (await res.json()) as SpotifyPlaybackApiResponse
      const item = data.item
      const prevDevice = this.deviceName
      this.deviceName = data.device?.name ?? null
      if (this.deviceName !== prevDevice || this.lastError) {
        this.lastError = null
        this.emitStatus()
      }

      if (!item || !item.name) {
        this.emit('media-update', {
          active: false,
          track: null,
          isPlaying: false,
          positionMs: 0,
          durationMs: 0,
          capturedAtMs: Date.now(),
          playbackRate: 1,
          canControl: false,
          canVolume: false
        } satisfies SpotifyMediaUpdate)
        return
      }

      const artist = (item.artists ?? []).map((a) => a.name).filter(Boolean).join(', ') || 'Spotify'
      const album = item.album?.name ?? ''
      const durationMs = Math.max(0, Number(item.duration_ms ?? 0))
      const positionMs = Math.max(0, Number(data.progress_ms ?? 0))
      const canControl = this.product === 'premium' && !data.device?.is_restricted
      const canVolume = canControl && data.device?.supports_volume !== false

      const track: Track = {
        id: `spotify:${item.id || `${item.name}|${artist}`}`,
        title: item.name,
        artist,
        album,
        durationMs,
        artworkUrl: this.pickBestArtwork(item.album?.images),
        source: 'spotify',
        appId: 'spotify-connect'
      }

      this.emit('media-update', {
        active: true,
        track,
        isPlaying: Boolean(data.is_playing),
        positionMs,
        durationMs,
        capturedAtMs: Date.now(),
        playbackRate: 1,
        canControl,
        canVolume
      } satisfies SpotifyMediaUpdate)

      nextDelay = data.is_playing ? POLL_PLAYING_MS : POLL_IDLE_MS
    } catch {
      // Keep polling gracefully on transient offline errors
      nextDelay = POLL_IDLE_MS
    } finally {
      this.polling = false
      this.schedulePoll(nextDelay)
    }
  }

  public async command(
    cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek',
    positionMs?: number,
    currentlyPlaying = false
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.auth.getTokens()) {
      return { ok: false, error: 'Spotify is not connected.' }
    }

    const effectiveCmd = cmd === 'toggle' ? (currentlyPlaying ? 'pause' : 'play') : cmd

    let path = ''
    let method = 'POST'
    if (effectiveCmd === 'play') {
      path = '/me/player/play'
      method = 'PUT'
    } else if (effectiveCmd === 'pause') {
      path = '/me/player/pause'
      method = 'PUT'
    } else if (effectiveCmd === 'next') {
      path = '/me/player/next'
      method = 'POST'
    } else if (effectiveCmd === 'prev') {
      path = '/me/player/previous'
      method = 'POST'
    } else if (effectiveCmd === 'seek') {
      const safePos = Math.max(0, Math.round(positionMs ?? 0))
      path = `/me/player/seek?position_ms=${safePos}`
      method = 'PUT'
    }

    try {
      const res = await this.apiRequest(path, { method })
      if (!res) {
        return { ok: false, error: 'Spotify session expired. Please reconnect.' }
      }
      if (res.status === 204 || res.status === 200 || res.status === 202) {
        setTimeout(() => {
          void this.pollOnce()
        }, 280)
        return { ok: true }
      }
      if (res.status === 403) {
        return {
          ok: false,
          error: 'Spotify playback controls require Spotify Premium and an active unlocked device.'
        }
      }
      if (res.status === 404) {
        return {
          ok: false,
          error: 'No active Spotify device found. Open Spotify on your PC or phone and start playing.'
        }
      }
      return { ok: false, error: `Spotify command failed (${res.status}).` }
    } catch {
      return { ok: false, error: 'Could not reach Spotify API.' }
    }
  }

  public async setVolume(volume: number): Promise<{ ok: boolean; error?: string }> {
    if (!this.auth.getTokens()) {
      return { ok: false, error: 'Spotify is not connected.' }
    }
    const safePct = Math.max(0, Math.min(100, Math.round((Number.isFinite(volume) ? volume : 0.82) * 100)))
    try {
      const res = await this.apiRequest(`/me/player/volume?volume_percent=${safePct}`, { method: 'PUT' })
      if (!res) return { ok: false, error: 'Spotify session expired. Please reconnect.' }
      if (res.status === 204 || res.status === 200 || res.status === 202) {
        return { ok: true }
      }
      if (res.status === 403) {
        return { ok: false, error: 'Spotify volume control requires Spotify Premium and a supported device.' }
      }
      if (res.status === 404) {
        return { ok: false, error: 'No active Spotify device found.' }
      }
      return { ok: false, error: `Spotify volume command failed (${res.status}).` }
    } catch {
      return { ok: false, error: 'Could not reach Spotify API.' }
    }
  }
}

export function buildSpotifyPlaybackState(
  upd: SpotifyMediaUpdate,
  base: PlaybackState,
  companionOpen: boolean,
  companionService: PlaybackState['companionService']
): PlaybackState {
  return {
    track: upd.track,
    isPlaying: upd.isPlaying,
    status: upd.isPlaying ? 'Playing' : 'Paused',
    positionMs: upd.positionMs,
    durationMs: upd.durationMs,
    playbackRate: upd.playbackRate,
    capturedAtMs: upd.capturedAtMs,
    sourceKind: 'spotify',
    activeAppId: 'spotify-connect',
    sessions: base.sessions,
    controls: {
      canPlay: upd.canControl,
      canPause: upd.canControl,
      canNext: upd.canControl,
      canPrev: upd.canControl,
      canSeek: upd.canControl,
      canVolume: upd.canVolume
    },
    bridgeAvailable: base.bridgeAvailable,
    bridgeError: base.bridgeError,
    companionOpen,
    companionService
  }
}
