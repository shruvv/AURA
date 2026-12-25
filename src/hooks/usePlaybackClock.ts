import { useEffect, useState } from 'react'
import { computeCurrentPositionMs, computeSyncSnapshot, type SyncSnapshot } from '../engines/synchronisation/syncEngine'
import type { LyricsDocument } from '../types/aura'

interface ClockParams {
  positionMs: number
  capturedAtMs: number
  isPlaying: boolean
  playbackRate: number
  durationMs: number
  lyrics: LyricsDocument | null
  syncOffsetMs: number
  active?: boolean
}

export function usePlaybackClock({
  positionMs,
  capturedAtMs,
  isPlaying,
  playbackRate,
  durationMs,
  lyrics,
  syncOffsetMs,
  active = true
}: ClockParams): SyncSnapshot {
  const [snap, setSnap] = useState<SyncSnapshot>(() =>
    computeSyncSnapshot(
      lyrics?.lines ?? [],
      computeCurrentPositionMs(positionMs, capturedAtMs, isPlaying, playbackRate, durationMs),
      syncOffsetMs,
      Boolean(lyrics?.synced)
    )
  )

  useEffect(() => {
    const update = () => {
      const curPos = computeCurrentPositionMs(positionMs, capturedAtMs, isPlaying, playbackRate, durationMs)
      setSnap(computeSyncSnapshot(lyrics?.lines ?? [], curPos, syncOffsetMs, Boolean(lyrics?.synced)))
    }

    update()
    if (!isPlaying || !active) return

    let rafId = 0
    let lastEmit = 0
    const hasWordSync = Boolean(lyrics?.hasWordSync)
    const minInterval = hasWordSync ? 32 : 85

    const loop = (ts: number) => {
      if (ts - lastEmit >= minInterval) {
        lastEmit = ts
        update()
      }
      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [positionMs, capturedAtMs, isPlaying, playbackRate, durationMs, lyrics, syncOffsetMs, active])

  return snap
}
