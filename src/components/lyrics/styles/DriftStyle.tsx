import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/** 8. DRIFT — weightless 5-line floating parallax horizon with alternating horizontal glide */
export function DriftStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const slots = [
    { offset: -2, cls: 'is-far is-prev-far' },
    { offset: -1, cls: 'is-near is-prev-near' },
    { offset: 0, cls: 'is-active' },
    { offset: 1, cls: 'is-near is-next-near' },
    { offset: 2, cls: 'is-far is-next-far' }
  ]

  return (
    <div className={`style-drift ${fontClass}`}>
      {slots.map(({ offset, cls }) => {
        const idx = activeIdx + offset
        const line = lines[idx]

        if (offset === 0) {
          if (!line) return <div key="drift-active-empty" className="drift-active-slot" aria-hidden="true" />
          const hasWords = Boolean(line.words && line.words.length > 0)
          return (
            <div key="drift-active-slot" className="drift-active-slot">
              <AnimatePresence initial={false}>
                <motion.div
                  key={line.id}
                  className="drift-active-motion"
                  initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    filter: 'blur(0px)',
                    transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                  }}
                  exit={{
                    opacity: 0,
                    y: -12,
                    filter: 'blur(8px)',
                    transition: { duration: 0.22, ease: 'easeOut' }
                  }}
                  onClick={() => onSeekLine(line.startMs)}
                >
                  <div className={`drift-line ${cls}`}>
                    {hasWords
                      ? line.words!.map((w, wi) => {
                          const reached = wi <= snap.wordIndex
                          const isCur = wi === snap.wordIndex
                          return (
                            <span
                              key={`${line.id}-drw-${wi}`}
                              className={`drift-word ${isCur ? 'is-current' : reached ? 'is-reached' : ''}`}
                            >
                              {w.text}
                            </span>
                          )
                        })
                      : line.text}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          )
        }

        if (!line) {
          return <div key={`drift-sp-${offset}`} className={`drift-spacer ${cls}`} aria-hidden="true" />
        }

        return (
          <div key={`drift-slot-${offset}`} className={`drift-row ${cls}`}>
            <button
              type="button"
              className={`drift-line ${cls}`}
              onClick={() => onSeekLine(line.startMs)}
            >
              {line.text}
            </button>
          </div>
        )
      })}
    </div>
  )
}
