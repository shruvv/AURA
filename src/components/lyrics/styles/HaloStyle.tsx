import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/** 9. HALO — suspended luminous floating phrase framed by a breathing ambient aura bloom */
export function HaloStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const activeLine = lines[activeIdx]
  const prevLine = lines[activeIdx - 1]
  const nextLine = lines[activeIdx + 1]

  if (!activeLine) return null

  const hasWords = Boolean(activeLine.words && activeLine.words.length > 0)

  return (
    <div className={`style-halo ${fontClass}`}>
      <div className="halo-bloom" aria-hidden="true" />
      <div className="halo-ring" aria-hidden="true" />

      {prevLine ? (
        <button
          type="button"
          className="halo-echo halo-echo-prev"
          onClick={() => onSeekLine(prevLine.startMs)}
        >
          {prevLine.text}
        </button>
      ) : (
        <div className="halo-spacer" aria-hidden="true" />
      )}

      <div className="halo-active-slot">
        <AnimatePresence initial={false}>
          <motion.div
            key={activeLine.id}
            className="halo-active-motion"
            initial={{ opacity: 0, scale: 0.96, y: 12, filter: 'blur(10px)' }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              filter: 'blur(0px)',
              transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
            }}
            exit={{
              opacity: 0,
              scale: 1.03,
              y: -10,
              filter: 'blur(10px)',
              transition: { duration: 0.24, ease: 'easeOut' }
            }}
            onClick={() => onSeekLine(activeLine.startMs)}
          >
            <div className={`halo-active-text ${hasWords ? 'has-words' : 'is-prism'}`}>
              {hasWords
                ? activeLine.words!.map((w, wi) => {
                    const reached = wi <= snap.wordIndex
                    const isCur = wi === snap.wordIndex
                    return (
                      <span
                        key={`${activeLine.id}-hw-${wi}`}
                        className={`halo-word ${isCur ? 'is-current' : reached ? 'is-reached' : ''}`}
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

      {nextLine ? (
        <button
          type="button"
          className="halo-echo halo-echo-next"
          onClick={() => onSeekLine(nextLine.startMs)}
        >
          {nextLine.text}
        </button>
      ) : (
        <div className="halo-spacer" aria-hidden="true" />
      )}
    </div>
  )
}
