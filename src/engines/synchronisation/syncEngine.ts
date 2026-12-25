import type { LyricLine, LyricWord } from '../../types/aura.ts'

export interface SyncSnapshot {
  positionMs: number
  lineIndex: number
  lineProgress: number
  wordIndex: number
  wordProgress: number
  activeLine: LyricLine | null
  activeWord: LyricWord | null
}

/**
 * Computes interpolated playback time from the last authoritative state snapshot.
 */
export function computeCurrentPositionMs(
  basePositionMs: number,
  capturedAtMs: number,
  isPlaying: boolean,
  playbackRate: number,
  durationMs: number,
  nowMs: number = Date.now()
): number {
  let pos = basePositionMs
  if (isPlaying && capturedAtMs > 0) {
    const delta = Math.max(0, nowMs - capturedAtMs) * (playbackRate || 1)
    pos += Math.min(delta, 10_000)
  }
  if (durationMs > 0) {
    pos = Math.min(durationMs, pos)
  }
  return Math.max(0, pos)
}

/**
 * Binary search for active lyric line at effectiveTimeMs (positionMs + syncOffsetMs).
 */
export function findActiveLineIndex(lines: LyricLine[], effectiveTimeMs: number): number {
  if (lines.length === 0) return -1
  if (effectiveTimeMs < lines[0].startMs - 80) return -1

  let lo = 0
  let hi = lines.length - 1
  let result = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].startMs <= effectiveTimeMs + 60) {
      result = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return result
}

export function computeSyncSnapshot(
  lines: LyricLine[],
  positionMs: number,
  syncOffsetMs: number,
  synced: boolean
): SyncSnapshot {
  if (!synced || lines.length === 0) {
    return {
      positionMs,
      lineIndex: -1,
      lineProgress: 0,
      wordIndex: -1,
      wordProgress: 0,
      activeLine: null,
      activeWord: null
    }
  }

  const effective = positionMs + syncOffsetMs
  const lineIndex = findActiveLineIndex(lines, effective)
  if (lineIndex < 0) {
    return {
      positionMs,
      lineIndex: -1,
      lineProgress: 0,
      wordIndex: -1,
      wordProgress: 0,
      activeLine: null,
      activeWord: null
    }
  }

  const activeLine = lines[lineIndex]
  const lineSpan = Math.max(250, activeLine.endMs - activeLine.startMs)
  const lineProgress = Math.max(0, Math.min(1, (effective - activeLine.startMs) / lineSpan))

  let wordIndex = -1
  let wordProgress = 0
  let activeWord: LyricWord | null = null

  if (activeLine.words && activeLine.words.length > 0) {
    const words = activeLine.words
    for (let i = 0; i < words.length; i++) {
      const w = words[i]
      if (effective >= w.startMs - 20) {
        wordIndex = i
        activeWord = w
        const span = Math.max(60, w.endMs - w.startMs)
        wordProgress = Math.max(0, Math.min(1, (effective - w.startMs) / span))
      } else {
        break
      }
    }
  }

  return {
    positionMs,
    lineIndex,
    lineProgress,
    wordIndex,
    wordProgress,
    activeLine,
    activeWord
  }
}

export function formatTime(ms: number): string {
  const safe = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
