import { useEffect, useRef, useState } from 'react'

const MOVE_THRESHOLD_PX = 3

/**
 * Reusable inactivity hook for fullscreen controls and cursor auto-hiding.
 * - Ignores sub-3px pointer jitter.
 * - Avoids redundant React state updates when already active.
 * - Restores controls when returning from another app or via keyboard/click.
 */
export function useInactivity(timeoutSeconds: number, enabled: boolean): boolean {
  const [idle, setIdle] = useState(false)
  const idleRef = useRef(false)
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!enabled) {
      idleRef.current = false
      setIdle(false)
      return
    }

    let timer: ReturnType<typeof setTimeout> | null = null
    const delayMs = Math.max(0.5, timeoutSeconds) * 1000

    const scheduleHide = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        if (!idleRef.current) {
          idleRef.current = true
          setIdle(true)
        }
      }, delayMs)
    }

    const markActive = () => {
      if (idleRef.current) {
        idleRef.current = false
        setIdle(false)
      }
      scheduleHide()
    }

    const onMouseMove = (e: MouseEvent) => {
      const prev = lastPointerRef.current
      if (
        prev &&
        Math.abs(e.clientX - prev.x) < MOVE_THRESHOLD_PX &&
        Math.abs(e.clientY - prev.y) < MOVE_THRESHOLD_PX
      ) {
        return
      }
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
      markActive()
    }

    const onVisibilityChange = () => {
      if (!document.hidden) markActive()
    }

    // Reveal immediately on mount / fullscreen entry
    markActive()

    window.addEventListener('mousemove', onMouseMove, { passive: true })
    window.addEventListener('mousedown', markActive, { passive: true })
    window.addEventListener('keydown', markActive)
    window.addEventListener('wheel', markActive, { passive: true })
    window.addEventListener('focus', markActive)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      if (timer) clearTimeout(timer)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mousedown', markActive)
      window.removeEventListener('keydown', markActive)
      window.removeEventListener('wheel', markActive)
      window.removeEventListener('focus', markActive)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [timeoutSeconds, enabled])

  return idle
}
