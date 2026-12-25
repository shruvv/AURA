import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/** 5. NEON — luminous album-tinted multi-layer atmospheric glow */
export function NeonStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const line = lines[activeIdx]
  const prev = lines[activeIdx - 1]
  const next = lines[activeIdx + 1]

  if (!line) return null

  const hasWords = Boolean(line.words && line.words.length > 0)

  return (
    <div className={`style-neon ${fontClass}`}>
      {prev ? (
        <button
          type="button"
          className="neon-line ghost"
          onClick={() => onSeekLine(prev.startMs)}
        >
          {prev.text}
        </button>
      ) : (
        <div className="neon-spacer" aria-hidden="true" />
      )}

      <div className="neon-active-slot">
        <AnimatePresence initial={false}>
          <motion.div
            key={line.id}
            className="neon-line active"
            initial={{ opacity: 0, scale: 0.96, filter: 'blur(6px)' }}
            animate={{
              opacity: 1,
              scale: 1,
              filter: 'blur(0px)',
              transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }}
            exit={{
              opacity: 0,
              scale: 1.02,
              filter: 'blur(5px)',
              transition: { duration: 0.16, ease: 'easeOut' }
            }}
            onClick={() => onSeekLine(line.startMs)}
          >
            {hasWords
              ? line.words!.map((w, wi) => {
                  const reached = wi <= snap.wordIndex
                  const isCur = wi === snap.wordIndex
                  return (
                    <span
                      key={`${line.id}-nw-${wi}`}
                      className={`lyric-word ${isCur ? 'neon-word-current' : ''}`}
                      style={{
                        color: reached ? '#ffffff' : 'rgba(var(--aura-highlight-rgb), 0.38)',
                        textShadow: isCur
                          ? '0 0 18px rgba(var(--aura-highlight-rgb), 0.95), 0 0 42px rgba(var(--aura-accent-rgb), 0.85)'
                          : undefined
                      }}
                    >
                      {w.text}
                    </span>
                  )
                })
              : line.text}
          </motion.div>
        </AnimatePresence>
      </div>

      {next ? (
        <button
          type="button"
          className="neon-line ghost"
          onClick={() => onSeekLine(next.startMs)}
        >
          {next.text}
        </button>
      ) : (
        <div className="neon-spacer" aria-hidden="true" />
      )}
    </div>
  )
}
