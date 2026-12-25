import { Minus, Square, Copy, X, Radio } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'

export function TitleBar() {
  const maximized = useAuraStore((s) => s.maximized)
  const playbackMode = useAuraStore((s) => s.playbackMode)
  const sourceKind = useAuraStore((s) => s.sourceKind)
  const activeAppId = useAuraStore((s) => s.activeAppId)
  const bridgeAvailable = useAuraStore((s) => s.bridgeAvailable)
  const setRoute = useAuraStore((s) => s.setRoute)

  const statusText = (() => {
    if (playbackMode === 'local') return 'Local Audio'
    if (sourceKind === 'companion') return 'Companion Window'
    if (sourceKind === 'spotify') return 'Spotify Connect · Live'
    if (sourceKind === 'gsmtc') {
      const lower = (activeAppId ?? '').toLowerCase()
      if (lower.includes('spotify')) return 'Spotify · Live'
      if (lower.includes('chrome') || lower.includes('edge') || lower.includes('brave') || lower.includes('firefox')) {
        return 'Browser Media · Live'
      }
      return 'Windows Media · Live'
    }
    return bridgeAvailable ? 'Listening for Windows Media' : 'Media Bridge Starting'
  })()

  const dotClass = playbackMode === 'live' && sourceKind !== 'none' ? 'live' : ''

  return (
    <header className="aura-titlebar">
      <div className="titlebar-brand">
        <span className="brand-mark" />
        <span className="brand-word">AURA</span>
      </div>

      <div className="titlebar-center">
        <button
          className="source-pill"
          title="Audio source status (click to configure or return to live detection)"
          onClick={() => setRoute('settings')}
        >
          <span className={`source-dot ${dotClass}`} />
          <Radio size={12} strokeWidth={1.7} />
          <span>{statusText}</span>
        </button>
      </div>

      <div className="titlebar-controls">
        <button
          className="win-btn"
          aria-label="Minimize"
          onClick={() => window.aura?.window.minimize()}
        >
          <Minus size={14} />
        </button>
        <button
          className="win-btn"
          aria-label={maximized ? 'Restore' : 'Maximize'}
          onClick={() => window.aura?.window.maximizeToggle()}
        >
          {maximized ? <Copy size={12} /> : <Square size={12} />}
        </button>
        <button
          className="win-btn close"
          aria-label="Close"
          onClick={() => window.aura?.window.close()}
        >
          <X size={15} />
        </button>
      </div>
    </header>
  )
}
