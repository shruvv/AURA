import { useEffect } from 'react'
import { create } from 'zustand'
import { localAudio } from '../services/music/audioEngine'

interface SystemAudioState {
  active: boolean
  error: string | null
  start: () => Promise<boolean>
  stop: () => void
}

let sysStream: MediaStream | null = null
let sysCtx: AudioContext | null = null
let sysAnalyser: AnalyserNode | null = null

export const useSystemAudioCapture = create<SystemAudioState>((set) => ({
  active: false,
  error: null,
  start: async () => {
    if (sysAnalyser) {
      set({ active: true, error: null })
      return true
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: 1, height: 1, frameRate: 1 },
        audio: true
      })
      // Stop the dummy video track immediately — we only need audio
      stream.getVideoTracks().forEach((t) => t.stop())
      const audioTracks = stream.getAudioTracks()
      if (audioTracks.length === 0) {
        set({ active: false, error: 'No system audio track available.' })
        return false
      }
      audioTracks[0].addEventListener('ended', () => {
        sysStream = null
        sysCtx?.close().catch(() => {})
        sysCtx = null
        sysAnalyser = null
        set({ active: false })
      })
      const ctx = new AudioContext()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.78
      src.connect(analyser)
      sysStream = stream
      sysCtx = ctx
      sysAnalyser = analyser
      set({ active: true, error: null })
      return true
    } catch {
      set({ active: false, error: 'System audio capture unavailable.' })
      return false
    }
  },
  stop: () => {
    if (sysStream) {
      sysStream.getTracks().forEach((t) => t.stop())
      sysStream = null
    }
    if (sysCtx) {
      sysCtx.close().catch(() => {})
      sysCtx = null
    }
    sysAnalyser = null
    set({ active: false, error: null })
  }
}))

interface MusicReactiveOptions {
  enabled: boolean
  isPlaying: boolean
  isLocalAudio: boolean
  intensity: number
  edgeBeat: boolean
  paused: boolean
}

/**
 * Drives clearly visible, smoothly damped CSS variables (--aura-beat-bass/mid/treble/edge)
 * directly on <html> at ~30fps with zero React re-renders.
 * Uses real Web Audio FFT for Local Audio or optional Windows loopback System Audio.
 */
export function useMusicReactive({
  enabled,
  isPlaying,
  isLocalAudio,
  intensity,
  edgeBeat,
  paused
}: MusicReactiveOptions): void {
  const sysActive = useSystemAudioCapture((s) => s.active)

  useEffect(() => {
    const root = document.documentElement.style
    const clear = () => {
      root.setProperty('--aura-beat-bass', '0')
      root.setProperty('--aura-beat-mid', '0')
      root.setProperty('--aura-beat-treble', '0')
      root.setProperty('--aura-beat-edge', '0')
    }

    if (!enabled || paused || intensity <= 0.01) {
      clear()
      return
    }

    const bins = new Uint8Array(128)
    let rafId = 0
    let lastTs = 0
    let t = 0
    let sBass = 0
    let sMid = 0
    let sTreble = 0

    const loop = (ts: number) => {
      rafId = requestAnimationFrame(loop)
      if (document.hidden || ts - lastTs < 33) return
      lastTs = ts

      const gain = Math.max(0, Math.min(1, intensity))
      const analyser = sysActive && sysAnalyser ? sysAnalyser : isLocalAudio ? localAudio.getAnalyser() : null

      let bass = 0
      let mid = 0
      let treble = 0

      if (analyser && (isPlaying || sysActive)) {
        analyser.getByteFrequencyData(bins)
        for (let i = 0; i < 10; i++) bass += bins[i]
        for (let i = 10; i < 42; i++) mid += bins[i]
        for (let i = 42; i < 96; i++) treble += bins[i]
        // Emphasise musical punch cleanly while staying capped at 1.0
        const bNorm = Math.pow(Math.min(1, (bass / (10 * 255)) * 1.65), 1.25)
        const mNorm = Math.min(1, (mid / (32 * 255)) * 1.5)
        const tNorm = Math.min(1, (treble / (54 * 255)) * 1.6)
        bass = bNorm * gain
        mid = mNorm * gain
        treble = tNorm * gain
      } else if (isPlaying) {
        // Gentle calm ambient breathing while playing without live loopback FFT
        t += 0.032
        const breath = 0.5 + 0.5 * Math.sin(t * 1.15)
        const swell = 0.5 + 0.5 * Math.sin(t * 0.62 + 1.4)
        bass = (0.16 + 0.44 * breath) * gain
        mid = (0.14 + 0.34 * swell) * gain
        treble = (0.1 + 0.24 * (0.5 + 0.5 * Math.cos(t * 0.9 + 0.5))) * gain
      } else {
        // Ultra-calm idle glow when paused
        t += 0.012
        const idleBreath = 0.5 + 0.5 * Math.sin(t * 0.9)
        bass = 0.08 * idleBreath * gain
        mid = 0.06 * idleBreath * gain
        treble = 0.04 * idleBreath * gain
      }

      // Smooth attack / gentle release so lighting feels lush and relaxing
      const atk = bass > sBass ? 0.38 : 0.14
      sBass += (bass - sBass) * atk
      sMid += (mid - sMid) * 0.2
      sTreble += (treble - sTreble) * 0.22

      root.setProperty('--aura-beat-bass', sBass.toFixed(3))
      root.setProperty('--aura-beat-mid', sMid.toFixed(3))
      root.setProperty('--aura-beat-treble', sTreble.toFixed(3))
      root.setProperty('--aura-beat-edge', edgeBeat ? Math.min(1, sBass * 0.85).toFixed(3) : '0')
    }

    rafId = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafId)
      clear()
    }
  }, [enabled, isPlaying, isLocalAudio, sysActive, intensity, edgeBeat, paused])
}
