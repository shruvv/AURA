import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/** 3. DREAMSCAPE — soft atmospheric drifting glow with colour blending & dissolving transitions */
export function DreamscapeStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const activeLine = lines[activeIdx]
  const prevLine = lines[activeIdx - 1]
  const nextLine = lines[activeIdx + 1]

  if (!activeLine) return null

  const hasWords = Boolean(activeLine.words && activeLine.words.length > 0)

  return (
    <div className={`style-dreamscape ${fontClass}`}>
      <div className="dream-row dream-row-prev">
        {prevLine ? (
          <button
            type="button"
            className="dream-ghost"
            onClick={() => onSeekLine(prevLine.startMs)}
          >
            {prevLine.text}
          </button>
        ) : (
          <div className="dream-spacer" aria-hidden="true" />
        )}
      </div>

      <div className="dream-active-slot">
        <AnimatePresence initial={false}>
          <motion.div
            key={activeLine.id}
            className="dream-active-wrap"
            initial={{ opacity: 0, filter: 'blur(8px)', y: 8 }}
            animate={{
              opacity: 1,
              filter: 'blur(0px)',
              y: 0,
              transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
            }}
            exit={{
              opacity: 0,
              filter: 'blur(8px)',
              y: -6,
              transition: { duration: 0.22, ease: 'easeOut' }
            }}
            onClick={() => onSeekLine(activeLine.startMs)}
          >
            <div className={`dream-active-line ${hasWords ? 'has-words' : 'is-gradient'}`}>
              {hasWords
                ? activeLine.words!.map((w, wi) => {
                    const reached = wi <= snap.wordIndex
                    const isCur = wi === snap.wordIndex
                    return (
                      <span
                        key={`${activeLine.id}-dw-${wi}`}
                        className={`dream-word ${isCur ? 'is-current' : reached ? 'is-reached' : ''}`}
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

      <div className="dream-row dream-row-next">
        {nextLine ? (
          <button
            type="button"
            className="dream-ghost"
            onClick={() => onSeekLine(nextLine.startMs)}
          >
            {nextLine.text}
          </button>
        ) : (
          <div className="dream-spacer" aria-hidden="true" />
        )}
      </div>
    </div>
  )
}
