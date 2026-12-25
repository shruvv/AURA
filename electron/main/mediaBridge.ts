import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { app } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import { EventEmitter } from 'events'
import type { MediaSessionInfo, PlaybackState, PlaybackStatus, Track } from '../../src/types/aura'

interface BridgeRawMessage {
  type: 'ready' | 'error' | 'state'
  message?: string
  active?: boolean
  appId?: string
  title?: string
  artist?: string
  album?: string
  albumArtist?: string
  playbackStatus?: string
  isPlaying?: boolean
  playbackRate?: number
  positionMs?: number
  durationMs?: number
  capturedAtMs?: number
  canPlay?: boolean
  canPause?: boolean
  canNext?: boolean
  canPrev?: boolean
  canSeek?: boolean
  artworkDataUrl?: string | null
  artworkChanged?: boolean
  sessions?: Array<{ appId: string; status: string }>
}

function friendlyAppLabel(appId: string): string {
  const lower = appId.toLowerCase()
  if (lower.includes('spotify')) return 'Spotify'
  if (lower.includes('chrome')) return 'Chrome (YouTube Music / Web)'
  if (lower.includes('msedge') || lower.includes('edge')) return 'Edge (YouTube Music / Web)'
  if (lower.includes('firefox')) return 'Firefox'
  if (lower.includes('brave')) return 'Brave'
  if (lower.includes('opera')) return 'Opera'
  if (lower.includes('applemusic') || lower.includes('itunes')) return 'Apple Music'
  if (lower.includes('vlc')) return 'VLC'
  if (lower.includes('foobar')) return 'foobar2000'
  if (lower.includes('ytmusic') || lower.includes('youtube')) return 'YouTube Music'
  const base = appId.split('!')[0]?.split('.').pop() || appId
  return base.replace(/\.exe$/i, '').slice(0, 28) || 'Media App'
}

export class GsmtcMediaBridge extends EventEmitter {
  private proc: ChildProcessWithoutNullStreams | null = null
  private buffer = ''
  private stopped = false
  private restartTimer: NodeJS.Timeout | null = null
  private lastArtworkByTrackKey = new Map<string, string | null>()
  private preferredAppId: string | null = null

  private state: PlaybackState = {
    track: null,
    isPlaying: false,
    status: 'Stopped',
    positionMs: 0,
    durationMs: 0,
    playbackRate: 1,
    capturedAtMs: Date.now(),
    sourceKind: 'none',
    activeAppId: null,
    sessions: [],
    controls: {
      canPlay: false,
      canPause: false,
      canNext: false,
      canPrev: false,
      canSeek: false
    },
    bridgeAvailable: false,
    bridgeError: null,
    companionOpen: false,
    companionService: 'ytmusic'
  }

  public getState(): PlaybackState {
    return this.state
  }

  private resolveScriptPath(): string {
    const candidates = [
      join(process.resourcesPath, 'MediaBridge', 'gsmtc-bridge.ps1'),
      join(app.getAppPath(), 'native', 'MediaBridge', 'gsmtc-bridge.ps1'),
      join(process.cwd(), 'native', 'MediaBridge', 'gsmtc-bridge.ps1')
    ]
    for (const candidate of candidates) {
      if (existsSync(candidate)) return candidate
    }
    return candidates[1]
  }

  public start(): void {
    if (process.platform !== 'win32') {
      this.state = {
        ...this.state,
        bridgeAvailable: false,
        bridgeError: 'Windows GSMTC is only available on Windows 10/11.'
      }
      this.emit('update', this.state)
      return
    }
    if (this.proc) return
    this.stopped = false

    const scriptPath = this.resolveScriptPath()
    if (!existsSync(scriptPath)) {
      this.state = {
        ...this.state,
        bridgeAvailable: false,
        bridgeError: `Media bridge script not found at ${scriptPath}`
      }
      this.emit('update', this.state)
      return
    }

    try {
      this.proc = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          scriptPath,
          '-PollMs',
          '450'
        ],
        {
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true
        }
      )
    } catch (err) {
      this.state = {
        ...this.state,
        bridgeAvailable: false,
        bridgeError: err instanceof Error ? err.message : 'Failed to start GSMTC bridge'
      }
      this.emit('update', this.state)
      return
    }

    this.proc.stdout.setEncoding('utf-8')
    this.proc.stdout.on('data', (chunk: string) => {
      this.buffer += chunk
      let idx = this.buffer.indexOf('\n')
      while (idx !== -1) {
        const line = this.buffer.slice(0, idx).trim()
        this.buffer = this.buffer.slice(idx + 1)
        if (line) this.handleLine(line)
        idx = this.buffer.indexOf('\n')
      }
    })

    this.proc.stderr.setEncoding('utf-8')
    this.proc.stderr.on('data', () => {
      // Suppress transient WinRT stderr noise
    })

    this.proc.on('exit', () => {
      this.proc = null
      if (!this.stopped) {
        this.state = { ...this.state, bridgeAvailable: false }
        this.emit('update', this.state)
        this.restartTimer = setTimeout(() => this.start(), 3500)
      }
    })

    this.proc.on('error', (err) => {
      this.proc = null
      this.state = {
        ...this.state,
        bridgeAvailable: false,
        bridgeError: err.message
      }
      this.emit('update', this.state)
    })
  }

  private handleLine(line: string): void {
    let msg: BridgeRawMessage
    try {
      msg = JSON.parse(line) as BridgeRawMessage
    } catch {
      return
    }

    if (msg.type === 'ready') {
      this.state = { ...this.state, bridgeAvailable: true, bridgeError: null }
      if (this.preferredAppId) {
        this.sendRaw({ cmd: 'select', appId: this.preferredAppId })
      }
      this.emit('update', this.state)
      return
    }

    if (msg.type === 'error') {
      this.state = {
        ...this.state,
        bridgeAvailable: false,
        bridgeError: msg.message ?? 'GSMTC error'
      }
      this.emit('update', this.state)
      return
    }

    if (msg.type === 'state') {
      const sessions: MediaSessionInfo[] = (msg.sessions ?? []).map((s) => ({
        appId: s.appId,
        label: friendlyAppLabel(s.appId),
        status: s.status
      }))

      if (!msg.active || (!msg.title && !msg.artist)) {
        this.state = {
          ...this.state,
          track: null,
          isPlaying: false,
          status: 'Stopped',
          positionMs: 0,
          durationMs: 0,
          sourceKind: 'none',
          activeAppId: null,
          sessions,
          bridgeAvailable: true,
          bridgeError: null,
          controls: {
            canPlay: false,
            canPause: false,
            canNext: false,
            canPrev: false,
            canSeek: false
          }
        }
        this.emit('update', this.state)
        return
      }

      const appId = msg.appId ?? ''
      const title = (msg.title ?? '').trim()
      const artist = (msg.artist ?? msg.albumArtist ?? '').trim()
      const album = (msg.album ?? '').trim()
      const trackKey = `${appId}|${title}|${artist}|${album}`

      if (msg.artworkChanged) {
        this.lastArtworkByTrackKey.set(trackKey, msg.artworkDataUrl ?? null)
        if (this.lastArtworkByTrackKey.size > 30) {
          const oldest = this.lastArtworkByTrackKey.keys().next().value
          if (oldest) this.lastArtworkByTrackKey.delete(oldest)
        }
      }

      const artworkUrl = this.lastArtworkByTrackKey.get(trackKey) ?? null
      const durationMs = Math.max(0, Number(msg.durationMs ?? 0))
      const positionMs = Math.max(0, Number(msg.positionMs ?? 0))

      const track: Track = {
        id: `gsmtc:${trackKey}`,
        title: title || 'Untitled Track',
        artist: artist || friendlyAppLabel(appId),
        album,
        durationMs,
        artworkUrl,
        source: 'gsmtc',
        appId
      }

      this.state = {
        ...this.state,
        track,
        isPlaying: Boolean(msg.isPlaying),
        status: (msg.playbackStatus as PlaybackStatus) || (msg.isPlaying ? 'Playing' : 'Paused'),
        positionMs,
        durationMs,
        playbackRate: Number(msg.playbackRate ?? 1) || 1,
        capturedAtMs: Number(msg.capturedAtMs ?? Date.now()),
        sourceKind: 'gsmtc',
        activeAppId: appId,
        sessions,
        bridgeAvailable: true,
        bridgeError: null,
        controls: {
          canPlay: Boolean(msg.canPlay),
          canPause: Boolean(msg.canPause),
          canNext: Boolean(msg.canNext),
          canPrev: Boolean(msg.canPrev),
          canSeek: Boolean(msg.canSeek)
        }
      }
      this.emit('update', this.state)
    }
  }

  private sendRaw(payload: Record<string, unknown>): boolean {
    if (!this.proc || !this.proc.stdin.writable) return false
    try {
      this.proc.stdin.write(`${JSON.stringify(payload)}\n`)
      return true
    } catch {
      return false
    }
  }

  public command(
    cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek',
    positionMs?: number
  ): boolean {
    if (cmd === 'seek') {
      return this.sendRaw({ cmd: 'seek', positionMs: Math.max(0, positionMs ?? 0) })
    }
    return this.sendRaw({ cmd })
  }

  public selectSession(appId: string | null): void {
    this.preferredAppId = appId
    this.sendRaw({ cmd: 'select', appId })
  }

  public stop(force = false): void {
    this.stopped = true
    if (this.restartTimer) {
      clearTimeout(this.restartTimer)
      this.restartTimer = null
    }
    if (this.proc) {
      const p = this.proc
      this.proc = null
      this.sendRaw({ cmd: 'quit' })
      try {
        p.stdin?.destroy()
        p.stdout?.destroy()
        p.stderr?.destroy()
      } catch {
        // ignore
      }
      if (force) {
        try {
          p.kill('SIGKILL')
        } catch {
          try { p.kill() } catch { /* already exited */ }
        }
      } else {
        setTimeout(() => {
          try {
            p.kill()
          } catch {
            // already exited
          }
        }, 120)
      }
    }
  }
}
