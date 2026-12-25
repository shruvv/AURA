import type { CSSProperties } from 'react'

interface EdgeGlowProps {
  enabled: boolean
  intensity: number
  thickness: number
  pulse: boolean
  paused: boolean
  animationSpeed: number
}

export function EdgeGlow({
  enabled,
  intensity,
  thickness,
  pulse,
  paused,
  animationSpeed
}: EdgeGlowProps) {
  if (!enabled || intensity <= 0.01) return null

  const size = Math.max(18, Math.min(120, thickness))
  const blur = Math.round(size * 0.72)
  const clamped = Math.max(0, Math.min(1, intensity))

  const frameStyle = {
    opacity: `min(1, calc(${clamped.toFixed(3)} * 0.72 + var(--aura-beat-edge, 0) * 0.62))`,
    '--edge-size': `calc(${size}px + var(--aura-beat-edge, 0) * 58px)`,
    '--edge-blur': `${blur}px`
  } as CSSProperties

  const dur = `${Math.round(9 / Math.max(0.5, animationSpeed))}s`

  return (
    <div
      className={`edge-glow-frame ${pulse ? 'pulse' : ''} ${paused ? 'is-paused' : ''}`}
      style={frameStyle}
      aria-hidden="true"
    >
      <div className="edge-glow-bar top" style={{ animationDuration: dur }} />
      <div className="edge-glow-bar bottom" style={{ animationDuration: dur }} />
      <div className="edge-glow-bar left" style={{ animationDuration: dur }} />
      <div className="edge-glow-bar right" style={{ animationDuration: dur }} />
      <div
        className="edge-glow-inset"
        style={{
          boxShadow: `inset 0 0 ${Math.round(size * 1.35)}px rgba(var(--aura-accent-rgb), ${(clamped * 0.34).toFixed(3)})`
        }}
      />
    </div>
  )
}
