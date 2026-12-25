import { useCallback, useEffect, useRef } from 'react'
import type { LyricLine } from '../../../types/aura'
import type { SyncSnapshot } from '../../../engines/synchronisation/syncEngine'

interface StyleProps {
  lines: LyricLine[]
  snap: SyncSnapshot
  onSeekLine: (startMs: number) => void
  fontClass: string
}

/**
 * Computes a gentle typography scale factor for unusually long lyric lines so
 * they wrap cleanly into 2–3 balanced lines without dominating or overflowing.
 */
function getLongLineClass(text: string): string {
  const len = text.trim().length
  if (len >= 96) return 'is-xlong'
  if (len >= 62) return 'is-long'
  return ''
}

/** 6. SCROLL — balanced, responsive vertical lyric stream with full clickable song context */
export function ScrollStyle({ lines, snap, onSeekLine, fontClass }: StyleProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const activeRef = useRef<HTMLButtonElement | null>(null)

  const centerActiveLine = useCallback((behavior: ScrollBehavior) => {
    const el = activeRef.current
    const container = containerRef.current
    if (!el || !container) return
    const containerRect = container.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const currentOffset = elRect.top - containerRect.top + container.scrollTop
    const targetTop = currentOffset - container.clientHeight * 0.5 + elRect.height * 0.5
    container.scrollTo({ top: Math.max(0, targetTop), behavior })
  }, [])

  useEffect(() => {
    centerActiveLine('smooth')
  }, [snap.lineIndex, centerActiveLine])

  // Keep the active line centered whenever window size, fullscreen, or DPI changes
  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      centerActiveLine('auto')
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [centerActiveLine])

  return (
    <div ref={containerRef} className={`style-scroll ${fontClass}`}>
      <div className="scroll-track">
        {lines.map((line, idx) => {
          const isActive = idx === snap.lineIndex
          const isPast = snap.lineIndex >= 0 && idx < snap.lineIndex
          const dist = snap.lineIndex >= 0 ? Math.abs(idx - snap.lineIndex) : idx
          const isNear = dist === 1
          const hasWords = isActive && Boolean(line.words && line.words.length > 0)
          const lengthCls = getLongLineClass(line.text)

          return (
            <button
              key={line.id}
              ref={isActive ? activeRef : undefined}
              type="button"
              className={`scroll-line ${lengthCls} ${isActive ? 'active' : isNear ? 'near' : isPast ? 'past' : ''}`}
              onClick={() => onSeekLine(line.startMs)}
            >
              {hasWords
                ? line.words!.map((w, wi) => (
                    <span
                      key={`${line.id}-sw-${wi}`}
                      className="lyric-word"
                      style={{
                        color: wi <= snap.wordIndex ? 'var(--aura-highlight)' : 'rgba(235, 232, 248, 0.42)',
                        textShadow: wi === snap.wordIndex ? '0 0 22px rgba(var(--aura-accent-rgb), 0.68)' : undefined
                      }}
                    >
                      {w.text}
                    </span>
                  ))
                : line.text}
            </button>
          )
        })}
      </div>
    </div>
  )
}
