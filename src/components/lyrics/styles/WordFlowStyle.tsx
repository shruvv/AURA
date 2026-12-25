import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/**
 * Computes progressive word reveal (0..1) using exact word timestamps when available,
 * or smoothly interpolated progress across the line when only line-sync exists.
 */
function getWordProgress(line: LyricLine, wordIdx: number, wordCount: number, snap: SyncSnapshot): number {
  if (line.words && line.words.length > 0) {
    if (wordIdx < snap.wordIndex) return 1
    if (wordIdx === snap.wordIndex) return Math.max(0.18, snap.wordProgress)
    return 0
  }
  if (wordCount <= 0) return 1
  const perWord = 1 / wordCount
  const start = wordIdx * perWord * 0.92
  const span = Math.max(perWord * 1.15, 0.14)
  return Math.max(0, Math.min(1, (snap.lineProgress - start) / span))
}

/** 1. WORD FLOW — calm progressive word-by-word reveal with subtle glow */
export function WordFlowStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const activeLine = lines[activeIdx]
  const prevLine = lines[activeIdx - 1]
  const nextLine = lines[activeIdx + 1]

  if (!activeLine) return null

  const hasExactWords = Boolean(activeLine.words && activeLine.words.length > 0)
  const tokens = hasExactWords
    ? activeLine.words!.map((w) => w.text)
    : activeLine.text.split(/(\s+)/).filter((part) => part.length > 0)

  const wordTokens = tokens.filter((t) => !/^\s+$/.test(t))
  let wordCounter = -1

  return (
    <div className={`style-word-flow ${fontClass}`}>
      {prevLine ? (
        <button
          type="button"
          className="wf-neighbor wf-prev"
          onClick={() => onSeekLine(prevLine.startMs)}
        >
          {prevLine.text}
        </button>
      ) : (
        <div className="wf-neighbor-spacer" aria-hidden="true" />
      )}

      <div className="wf-active-wrap">
        <AnimatePresence initial={false}>
          <motion.div
            key={activeLine.id}
            className="wf-active-line"
            initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
            animate={{
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }}
            exit={{
              opacity: 0,
              y: -8,
              filter: 'blur(4px)',
              transition: { duration: 0.18, ease: 'easeOut' }
            }}
            onClick={() => onSeekLine(activeLine.startMs)}
          >
            {tokens.map((part, i) => {
              if (/^\s+$/.test(part)) {
                return <span key={`${activeLine.id}-ws-${i}`}> </span>
              }
              wordCounter += 1
              const wi = wordCounter
              const progress =
                snap.lineIndex < 0 ? 0.24 : getWordProgress(activeLine, wi, wordTokens.length, snap)
              const isReached = progress > 0.05
              const isCurrent = hasExactWords
                ? wi === snap.wordIndex
                : progress > 0.05 && progress < 0.96

              const opacity = 0.2 + progress * 0.8
              const translateY = (1 - progress) * 7
              const blur = (1 - progress) * 1.8

              return (
                <span
                  key={`${activeLine.id}-w-${i}`}
                  className={`wf-word ${isCurrent ? 'is-current' : isReached ? 'is-reached' : ''}`}
                  style={{
                    opacity,
                    transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
                    filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : 'none'
                  }}
                >
                  {part}
                </span>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      {nextLine ? (
        <button
          type="button"
          className="wf-neighbor wf-next"
          onClick={() => onSeekLine(nextLine.startMs)}
        >
          {nextLine.text}
        </button>
      ) : (
        <div className="wf-neighbor-spacer" aria-hidden="true" />
      )}
    </div>
  )
}
