import { useEffect } from 'react'
import { useAuraStore } from '../stores/useAuraStore'

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable

      const store = useAuraStore.getState()

      if (e.key === 'Escape' && store.fullscreen) {
        e.preventDefault()
        store.setFullscreen(false)
        return
      }

      if (isTyping) return

      if (e.code === 'Space') {
        e.preventDefault()
        store.togglePlayPause()
      } else if (e.key === 'f' || e.key === 'F') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault()
          store.setFullscreen(!store.fullscreen)
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        store.seekTo(store.positionMs + (e.shiftKey ? 15000 : 5000))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        store.seekTo(store.positionMs - (e.shiftKey ? 15000 : 5000))
      } else if (e.key === '[') {
        e.preventDefault()
        store.nudgeSyncOffset(-100)
      } else if (e.key === ']') {
        e.preventDefault()
        store.nudgeSyncOffset(100)
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l' && !e.shiftKey) {
        e.preventDefault()
        store.toggleFloating()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        store.setRoute('search')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
