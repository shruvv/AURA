export type LocalAudioCallbacks = {
  onTimeUpdate: (positionMs: number, durationMs: number, isPlaying: boolean) => void
  onEnded: () => void
  onError: (msg: string) => void
}

class LocalAudioEngine {
  private audio: HTMLAudioElement | null = null
  private callbacks: LocalAudioCallbacks | null = null
  private currentUrl: string | null = null
  private audioCtx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private sourceNode: MediaElementAudioSourceNode | null = null

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio()
      this.audio.preload = 'metadata'
      this.audio.addEventListener('timeupdate', () => this.emitState())
      this.audio.addEventListener('loadedmetadata', () => this.emitState())
      this.audio.addEventListener('play', () => this.emitState())
      this.audio.addEventListener('pause', () => this.emitState())
      this.audio.addEventListener('ended', () => {
        this.emitState()
        this.callbacks?.onEnded()
      })
      this.audio.addEventListener('error', () => {
        this.callbacks?.onError('Unable to play this audio file.')
      })
    }
    return this.audio
  }

  private emitState(): void {
    if (!this.audio || !this.callbacks) return
    const pos = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime * 1000 : 0
    const dur = Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0
    this.callbacks.onTimeUpdate(pos, dur, !this.audio.paused && !this.audio.ended)
  }

  public bind(cb: LocalAudioCallbacks): void {
    this.callbacks = cb
  }

  public async loadAndPlay(url: string, volume: number, startPositionMs = 0): Promise<void> {
    const audio = this.ensureAudio()
    audio.volume = Math.max(0, Math.min(1, volume))
    if (this.currentUrl !== url) {
      this.currentUrl = url
      audio.src = url
      audio.load()
    }
    if (startPositionMs > 0) {
      const applySeek = () => {
        if (Number.isFinite(audio.duration)) {
          audio.currentTime = Math.max(0, Math.min(audio.duration, startPositionMs / 1000))
        }
      }
      if (audio.readyState >= 1) applySeek()
      else audio.addEventListener('loadedmetadata', applySeek, { once: true })
    }
    try {
      await audio.play()
    } catch {
      this.callbacks?.onError('Playback blocked or format unsupported.')
    }
  }

  public play(): void {
    this.audio?.play().catch(() => {})
  }

  public pause(): void {
    this.audio?.pause()
  }

  public stop(): void {
    if (!this.audio) return
    this.audio.pause()
    this.audio.currentTime = 0
  }

  public seek(positionMs: number): void {
    if (!this.audio || !Number.isFinite(this.audio.duration)) return
    this.audio.currentTime = Math.max(0, Math.min(this.audio.duration, positionMs / 1000))
    this.emitState()
  }

  public setVolume(v: number): void {
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, v))
  }

  public getPositionMs(): number {
    return this.audio && Number.isFinite(this.audio.currentTime) ? this.audio.currentTime * 1000 : 0
  }

  public getDurationMs(): number {
    return this.audio && Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0
  }

  public isPlaying(): boolean {
    return Boolean(this.audio && !this.audio.paused && !this.audio.ended)
  }

  /**
   * Returns a real Web Audio AnalyserNode for local <audio> playback FFT visualisation.
   */
  public getAnalyser(): AnalyserNode | null {
    if (!this.audio) return null
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext()
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {})
      }
      if (!this.sourceNode) {
        this.sourceNode = this.audioCtx.createMediaElementSource(this.audio)
        this.analyser = this.audioCtx.createAnalyser()
        this.analyser.fftSize = 256
        this.analyser.smoothingTimeConstant = 0.82
        this.sourceNode.connect(this.analyser)
        this.analyser.connect(this.audioCtx.destination)
      }
      return this.analyser
    } catch {
      return null
    }
  }
}

export const localAudio = new LocalAudioEngine()
