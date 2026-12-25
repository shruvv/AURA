import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'
import { formatTime } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/** 4. KINETIC — expressive controlled sliding, scaling, and dynamic word emphasis */
export function KineticStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const activeLine = lines[activeIdx]
  const prevLine = lines[activeIdx - 1]
  const nextLine = lines[activeIdx + 1]

  if (!activeLine) return null

  const hasWords = Boolean(activeLine.words && activeLine.words.length > 0)
  const tokens = hasWords
    ? activeLine.words!.map((w) => w.text)
    : activeLine.text.split(/(\s+)/).filter((part) => part.length > 0)
  const wordCount = tokens.filter((t) => !/^\s+$/.test(t)).length
  let wordCounter = -1

  return (
    <div className={`style-kinetic ${fontClass}`}>
      <div className="kinetic-meta">
        <span className="kinetic-index">{String(activeIdx + 1).padStart(2, '0')}</span>
        <span className="kinetic-rule" aria-hidden="true" />
        <span className="kinetic-time">{formatTime(activeLine.startMs)}</span>
      </div>

      {prevLine ? (
        <button
          type="button"
          className="kinetic-neighbor kinetic-prev"
          onClick={() => onSeekLine(prevLine.startMs)}
        >
          {prevLine.text}
        </button>
      ) : (
        <div className="kinetic-spacer" aria-hidden="true" />
      )}

      <div className="kinetic-active-slot">
        <AnimatePresence initial={false}>
          <motion.div
            key={activeLine.id}
            className="kinetic-active-line"
            initial={{ opacity: 0, x: -20, scale: 0.975 }}
            animate={{
              opacity: 1,
              x: 0,
              scale: 1,
              transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }}
            exit={{
              opacity: 0,
              x: 16,
              scale: 0.985,
              transition: { duration: 0.18, ease: 'easeOut' }
            }}
            onClick={() => onSeekLine(activeLine.startMs)}
          >
            {tokens.map((part, i) => {
              if (/^\s+$/.test(part)) {
                return <span key={`${activeLine.id}-kws-${i}`}> </span>
              }
              wordCounter += 1
              const wi = wordCounter
              const approxIdx = Math.min(wordCount - 1, Math.floor(snap.lineProgress * wordCount))
              const isReached =
                snap.lineIndex < 0 ? false : hasWords ? wi <= snap.wordIndex : wi <= approxIdx
              const isCurrent =
                snap.lineIndex < 0 ? false : hasWords ? wi === snap.wordIndex : wi === approxIdx

              return (
                <span
                  key={`${activeLine.id}-kw-${i}`}
                  className={`kinetic-word ${isCurrent ? 'is-current' : isReached ? 'is-reached' : 'is-upcoming'}`}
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
          className="kinetic-neighbor kinetic-next"
          onClick={() => onSeekLine(nextLine.startMs)}
        >
          {nextLine.text}
        </button>
      ) : (
        <div className="kinetic-spacer" aria-hidden="true" />
      )}
    </div>
  )
}
