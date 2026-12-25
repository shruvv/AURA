import { EventEmitter } from 'events'
import type { PlaybackState } from '../../src/types/aura'
import { GsmtcMediaBridge } from './mediaBridge'

export interface MediaBridgeAdapter extends EventEmitter {
  readonly platformName: 'win32' | 'darwin' | 'linux' | 'other'
  getState(): PlaybackState
  start(): void
  stop(force?: boolean): void
  command(cmd: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek', positionMs?: number): boolean
  selectSession(appId: string | null): void
}

function createEmptyPlaybackState(bridgeError: string | null): PlaybackState {
  return {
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
    bridgeError,
    companionOpen: false,
    companionService: 'ytmusic'
  }
}

/**
 * Honest no-op adapter for macOS / Linux until native NowPlaying / MPRIS bridges are implemented.
 * Users on those platforms can still use Spotify Connect, YouTube Music companion, and Local Library.
 */
class UnsupportedPlatformMediaBridge extends EventEmitter implements MediaBridgeAdapter {
  public readonly platformName: 'darwin' | 'linux' | 'other'
  private state: PlaybackState

  constructor(platform: NodeJS.Platform) {
    super()
    this.platformName = platform === 'darwin' ? 'darwin' : platform === 'linux' ? 'linux' : 'other'
    const label =
      this.platformName === 'darwin'
        ? 'macOS system media bridge (NowPlaying) is not implemented yet.'
        : this.platformName === 'linux'
          ? 'Linux system media bridge (MPRIS) is not implemented yet.'
          : 'System media bridge is only available on Windows 10/11.'
    this.state = createEmptyPlaybackState(
      `${label} Use Spotify Connect, YouTube Music, or Local Library instead.`
    )
  }

  public getState(): PlaybackState {
    return this.state
  }

  public start(): void {
    this.emit('update', this.state)
  }

  public stop(): void {
    // nothing to stop
  }

  public command(): boolean {
    return false
  }

  public selectSession(): void {
    // no-op
  }
}

class WindowsGsmtcAdapter extends GsmtcMediaBridge implements MediaBridgeAdapter {
  public readonly platformName = 'win32' as const
}

export function createPlatformMediaBridge(): MediaBridgeAdapter {
  if (process.platform === 'win32') {
    return new WindowsGsmtcAdapter()
  }
  return new UnsupportedPlatformMediaBridge(process.platform)
}
