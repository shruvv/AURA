import { motion, AnimatePresence } from 'motion/react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  fontClass: string
}

/** 7. MINIMAL — quiet single-line listening canvas */
export function MinimalStyle({ lines, snap, fontClass }: StyleProps) {
  const activeIdx = Math.max(0, snap.lineIndex)
  const line = lines[activeIdx]
  if (!line) return null

  return (
    <div className={`style-minimal ${fontClass}`}>
      <div className="minimal-slot">
        <AnimatePresence initial={false}>
          <motion.div
            key={line.id}
            className="minimal-line"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.16, ease: 'easeOut' } }}
          >
            {line.text}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="minimal-hairline" />
    </div>
  )
}
