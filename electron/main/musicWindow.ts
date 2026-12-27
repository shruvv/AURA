import { BrowserWindow, session } from 'electron'
import { join } from 'path'
import { EventEmitter } from 'events'
import type { CompanionService, Track } from '../../src/types/aura'

export interface CompanionMediaUpdate {
  active: boolean
  service: CompanionService
  track: Track | null
  isPlaying: boolean
  positionMs: number
  durationMs: number
  capturedAtMs: number
  playbackRate: number
}

const SERVICE_URLS: Record<CompanionService, string> = {
  ytmusic: 'https://music.youtube.com/',
  youtube: 'https://www.youtube.com/'
}

const SEARCH_URLS: Record<CompanionService, (q: string) => string> = {
  ytmusic: (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
  youtube: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
}

const AUTH_HOSTS = [
  'accounts.google.com',
  'myaccount.google.com'
]

const ALLOWED_HOSTS = [
  'youtube.com',
  'music.youtube.com',
  'consent.youtube.com',
  ...AUTH_HOSTS
]

function isHostInList(rawUrl: string, hosts: string[]): boolean {
  try {
    const u = new URL(rawUrl)
    if (u.protocol !== 'https:') return false
    return hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))
  } catch {
    return false
  }
}

function isAllowedUrl(rawUrl: string): boolean {
  return isHostInList(rawUrl, ALLOWED_HOSTS)
}

function isAuthPopupUrl(rawUrl: string): boolean {
  return isHostInList(rawUrl, AUTH_HOSTS)
}

export class CompanionMusicWindow extends EventEmitter {
  private win: BrowserWindow | null = null
  private popups = new Set<BrowserWindow>()
  private currentService: CompanionService = 'ytmusic'
  private lastVolume = 0.82

  public isOpen(): boolean {
    return Boolean(this.win && !this.win.isDestroyed())
  }

  public getService(): CompanionService {
    return this.currentService
  }

  public open(service: CompanionService, searchQuery?: string): void {
    const safeService: CompanionService = service === 'youtube' ? 'youtube' : 'ytmusic'
    this.currentService = safeService
    const targetUrl =
      searchQuery && searchQuery.trim()
        ? SEARCH_URLS[safeService](searchQuery.trim())
        : SERVICE_URLS[safeService]

    if (this.win && !this.win.isDestroyed()) {
      this.win.loadURL(targetUrl).catch((err) => {
        console.error('[AURA] Companion loadURL failed:', err)
      })
      this.win.show()
      this.win.focus()
      this.emit('state-change', { open: true, service: this.currentService })
      return
    }

    const ses = session.fromPartition('persist:aura-music')
    ses.setPermissionRequestHandler((_wc, _permission, callback) => {
      callback(false)
    })

    this.win = new BrowserWindow({
      width: 1180,
      height: 780,
      minWidth: 760,
      minHeight: 540,
      backgroundColor: '#0a0a0f',
      title: safeService === 'youtube' ? 'AURA — YouTube' : 'AURA — YouTube Music',
      autoHideMenuBar: true,
      webPreferences: {
        partition: 'persist:aura-music',
        preload: join(__dirname, '../preload/musicPreload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })

    this.win.webContents.setWindowOpenHandler(({ url }) => {
      // Only allow Google sign-in flows to spawn a popup window
      if (isAuthPopupUrl(url)) {
        return { action: 'allow' }
      }
      // Keep same-site links inside the existing companion window instead of spawning popups
      if (isAllowedUrl(url) && this.win && !this.win.isDestroyed()) {
        this.win.loadURL(url).catch((err) => {
          console.error('[AURA] Companion navigation failed:', err)
        })
      }
      return { action: 'deny' }
    })

    this.win.webContents.on('will-navigate', (event, url) => {
      if (!isAllowedUrl(url)) {
        event.preventDefault()
      }
    })

    this.win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (isMainFrame && errorCode !== -3) {
        console.error(`[AURA] Companion failed to load ${validatedURL}: ${errorDescription} (${errorCode})`)
      }
    })

    // Track any auth/YouTube popup windows so they close cleanly with AURA
    this.win.webContents.on('did-create-window', (child) => {
      this.popups.add(child)
      child.on('closed', () => {
        this.popups.delete(child)
      })
    })

    this.win.on('closed', () => {
      this.win = null
      this.emit('state-change', { open: false, service: this.currentService })
      this.emit('media-update', {
        active: false,
        service: this.currentService,
        track: null,
        isPlaying: false,
        positionMs: 0,
        durationMs: 0,
        capturedAtMs: Date.now(),
        playbackRate: 1
      } satisfies CompanionMediaUpdate)
    })

    this.win.webContents.on('did-finish-load', () => {
      void this.setVolume(this.lastVolume)
    })

    this.win.loadURL(targetUrl).catch((err) => {
      console.error('[AURA] Companion initial loadURL failed:', err)
    })
    this.emit('state-change', { open: true, service: this.currentService })
  }

  public focus(): void {
    if (this.win && !this.win.isDestroyed()) {
      if (this.win.isMinimized()) this.win.restore()
      this.win.show()
      this.win.focus()
    }
  }

  public close(force = false): void {
    for (const popup of this.popups) {
      if (!popup.isDestroyed()) {
        if (force) popup.destroy()
        else popup.close()
      }
    }
    this.popups.clear()

    if (this.win && !this.win.isDestroyed()) {
      try {
        this.win.webContents.executeJavaScript(
          `document.querySelectorAll('video, audio').forEach(m => { try { m.pause(); m.src = ''; } catch {} })`,
          true
        ).catch(() => {})
      } catch {
        // ignore if already tearing down
      }
      if (force) this.win.destroy()
      else this.win.close()
    }
    this.win = null
  }

  public async command(
    cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek',
    positionMs?: number
  ): Promise<boolean> {
    if (!this.win || this.win.isDestroyed()) return false
    const safePos = Math.max(0, Number(positionMs ?? 0)) / 1000
    const script = (() => {
      if (cmd === 'play') {
        return `(() => { const m = document.querySelector('video, audio'); if (m) { m.play().catch(()=>{}); return true; } return false; })()`
      }
      if (cmd === 'pause') {
        return `(() => { const m = document.querySelector('video, audio'); if (m) { m.pause(); return true; } return false; })()`
      }
      if (cmd === 'toggle') {
        return `(() => { const m = document.querySelector('video, audio'); if (m) { if (m.paused) m.play().catch(()=>{}); else m.pause(); return true; } const btn = document.querySelector('#play-pause-button, [data-testid="control-button-playpause"], .ytp-play-button'); if (btn) { btn.click(); return true; } return false; })()`
      }
      if (cmd === 'next') {
        return `(() => { const btn = document.querySelector('.next-button, [data-testid="control-button-skip-forward"], .ytp-next-button'); if (btn) { btn.click(); return true; } return false; })()`
      }
      if (cmd === 'prev') {
        return `(() => { const btn = document.querySelector('.previous-button, [data-testid="control-button-skip-back"], .ytp-prev-button'); if (btn) { btn.click(); return true; } return false; })()`
      }
      return `(() => { const m = document.querySelector('video, audio'); if (m && Number.isFinite(m.duration)) { m.currentTime = Math.max(0, Math.min(m.duration, ${safePos})); return true; } return false; })()`
    })()

    try {
      const ok = await this.win.webContents.executeJavaScript(script, true)
      return Boolean(ok)
    } catch {
      return false
    }
  }

  public async setVolume(volume: number): Promise<boolean> {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.82))
    this.lastVolume = clamped
    if (!this.win || this.win.isDestroyed()) return false
    const script = `(() => {
      const els = document.querySelectorAll('video, audio');
      if (!els.length) return false;
      els.forEach(m => { try { m.volume = ${clamped}; m.muted = ${clamped === 0}; } catch {} });
      return true;
    })()`
    try {
      const ok = await this.win.webContents.executeJavaScript(script, true)
      return Boolean(ok)
    } catch {
      return false
    }
  }

  public handlePreloadUpdate(raw: {
    videoId?: string
    title?: string
    artist?: string
    album?: string
    artworkUrl?: string | null
    isPlaying?: boolean
    positionMs?: number
    durationMs?: number
    playbackRate?: number
    url?: string
  }): void {
    const title = (raw.title ?? '').trim()
    if (!title) return
    const artist = (raw.artist ?? '').trim()
    const album = (raw.album ?? '').trim()
    const videoId = (raw.videoId ?? '').trim()
    let service: CompanionService = this.currentService
    if (raw.url?.includes('music.youtube.com')) service = 'ytmusic'
    else if (raw.url?.includes('youtube.com')) service = 'youtube'

    const trackKey = videoId
      ? `${service}|${videoId}|${title}`
      : `${service}|${title}|${artist}`

    const track: Track = {
      id: `companion:${trackKey}`,
      title,
      artist: artist || (service === 'ytmusic' ? 'YouTube Music' : 'YouTube'),
      album,
      durationMs: Math.max(0, Number(raw.durationMs ?? 0)),
      artworkUrl: raw.artworkUrl ?? null,
      source: 'companion',
      appId: service
    }

    this.emit('media-update', {
      active: true,
      service,
      track,
      isPlaying: Boolean(raw.isPlaying),
      positionMs: Math.max(0, Number(raw.positionMs ?? 0)),
      durationMs: Math.max(0, Number(raw.durationMs ?? 0)),
      capturedAtMs: Date.now(),
      playbackRate: Number(raw.playbackRate ?? 1) || 1
    } satisfies CompanionMediaUpdate)
  }
}
