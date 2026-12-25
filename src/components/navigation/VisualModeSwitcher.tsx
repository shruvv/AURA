import { AlignLeft, Sparkles } from 'lucide-react'
import type { VisualMode } from '../../types/aura'

interface VisualModeSwitcherProps {
  mode: VisualMode
  onChange: (mode: VisualMode) => void
  compact?: boolean
}

const MODES: Array<{
  id: VisualMode
  label: string
  icon: typeof AlignLeft
  hint: string
}> = [
  { id: 'lyrics', label: 'Lyrics', icon: AlignLeft, hint: 'Synchronised lyrics stage' },
  { id: 'ambient', label: 'Ambient Glow', icon: Sparkles, hint: 'Cohesive glowing ambient experience' }
]

export function VisualModeSwitcher({ mode, onChange, compact = false }: VisualModeSwitcherProps) {
  return (
    <div
      role="tablist"
      aria-label="Stage view"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: 3,
        borderRadius: 99,
        background: 'rgba(10, 10, 16, 0.56)',
        border: '1px solid var(--border-subtle)',
        backdropFilter: 'blur(16px)'
      }}
    >
      {MODES.map(({ id, label, icon: Icon, hint }) => {
        const active = mode === id
        return (
          <button
            key={id}
            role="tab"
            aria-selected={active}
            title={hint}
            onClick={() => onChange(id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: compact ? 5 : 6,
              padding: compact ? '5px 11px' : '6px 14px',
              borderRadius: 99,
              fontSize: compact ? 11 : 12,
              fontWeight: active ? 500 : 400,
              color: active ? 'var(--aura-highlight)' : 'var(--text-secondary)',
              background: active ? 'rgba(var(--aura-accent-rgb), 0.22)' : 'transparent',
              border: active ? '1px solid rgba(var(--aura-accent-rgb), 0.44)' : '1px solid transparent',
              transition: 'all 0.2s var(--ease-aura)'
            }}
          >
            <Icon size={compact ? 12 : 13} />
            <span>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
