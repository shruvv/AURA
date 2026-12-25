import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/** 2. PULSE — signature luminous kinetic typography responsive to musical intensity */
export function PulseStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const activeLine = lines[activeIdx]
  const prevLine = lines[activeIdx - 1]
  const nextLine = lines[activeIdx + 1]

  if (!activeLine) return null

  const hasWords = Boolean(activeLine.words && activeLine.words.length > 0)

  return (
    <div className={`style-pulse ${fontClass}`}>
      <div className="pulse-aura-halo" aria-hidden="true" />

      {prevLine ? (
        <button
          type="button"
          className="pulse-echo pulse-echo-prev"
          onClick={() => onSeekLine(prevLine.startMs)}
        >
          {prevLine.text}
        </button>
      ) : (
        <div className="pulse-echo-spacer" aria-hidden="true" />
      )}

      <div className="pulse-hero-slot">
        <AnimatePresence initial={false}>
          <motion.div
            key={activeLine.id}
            className="pulse-hero-motion"
            initial={{ opacity: 0, scale: 0.95, y: 12, filter: 'blur(8px)' }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              filter: 'blur(0px)',
              transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
            }}
            exit={{
              opacity: 0,
              scale: 1.03,
              y: -10,
              filter: 'blur(6px)',
              transition: { duration: 0.18, ease: 'easeOut' }
            }}
            onClick={() => onSeekLine(activeLine.startMs)}
          >
            <div className="pulse-hero-text">
              {hasWords
                ? activeLine.words!.map((w, wi) => {
                    const reached = wi <= snap.wordIndex
                    const isCur = wi === snap.wordIndex
                    return (
                      <span
                        key={`${activeLine.id}-pw-${wi}`}
                        className={`pulse-word ${isCur ? 'is-current' : reached ? 'is-reached' : ''}`}
                      >
                        {w.text}
                      </span>
                    )
                  })
                : activeLine.text}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="pulse-beam" aria-hidden="true" />

      {nextLine ? (
        <button
          type="button"
          className="pulse-echo pulse-echo-next"
          onClick={() => onSeekLine(nextLine.startMs)}
        >
          {nextLine.text}
        </button>
      ) : (
        <div className="pulse-echo-spacer" aria-hidden="true" />
      )}
    </div>
  )
}
