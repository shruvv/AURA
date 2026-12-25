import { useRef, useState, type CSSProperties } from 'react'
import { Disc3 } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'

interface ArtworkFrameProps {
  src: string | null
  title: string
  size?: number | string
  radius?: number
  glow?: boolean
  className?: string
}

export function ArtworkFrame({
  src,
  title,
  size = 56,
  radius = 12,
  glow = false,
  className = ''
}: ArtworkFrameProps) {
  const dim = typeof size === 'number' ? `${size}px` : size
  const artwork3dEnabled = useAuraStore((s) => s.settings.artwork3dEnabled)
  const artwork3dIntensity = useAuraStore((s) => s.settings.artwork3dIntensity)
  const artwork3dFloat = useAuraStore((s) => s.settings.artwork3dFloat)
  const artwork3dGloss = useAuraStore((s) => s.settings.artwork3dGloss)
  const windowFocused = useAuraStore((s) => s.windowFocused)
  const reduceMotion = useAuraStore((s) => s.settings.reduceMotionWhenInactive)

  const interactive = glow && artwork3dEnabled && artwork3dIntensity > 0.01
  const floatActive = interactive && artwork3dFloat && !(reduceMotion && !windowFocused)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovered: false })

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || !wrapRef.current) return
    const rect = wrapRef.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5
    const maxDeg = 8.5 * artwork3dIntensity
    setTilt({
      rx: -py * maxDeg * 2,
      ry: px * maxDeg * 2,
      gx: Math.round((px + 0.5) * 100),
      gy: Math.round((py + 0.5) * 100),
      hovered: true
    })
  }

  const handleLeave = () => {
    if (!interactive) return
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovered: false })
  }

  const floatAmp = Math.round(6 * artwork3dIntensity)
  const wrapperStyle: CSSProperties = {
    position: 'relative',
    width: dim,
    height: dim,
    flexShrink: 0,
    perspective: interactive ? '1100px' : undefined,
    '--art-float-amp': `${floatAmp}px`
  } as CSSProperties

  const innerStyle: CSSProperties = {
    position: 'relative',
    width: '100%',
    height: '100%',
    borderRadius: radius,
    overflow: 'hidden',
    background: 'linear-gradient(135deg, rgba(var(--aura-dom-rgb), 0.55), rgba(var(--aura-sec-rgb), 0.4))',
    border: '1px solid rgba(255, 255, 255, 0.13)',
    boxShadow: glow
      ? `0 28px 72px rgba(0, 0, 0, 0.62), 0 0 calc(56px + var(--aura-beat-bass, 0) * 52px) rgba(var(--aura-accent-rgb), calc(0.24 + var(--aura-beat-bass, 0) * 0.28))`
      : '0 6px 18px rgba(0, 0, 0, 0.36)',
    display: 'grid',
    placeItems: 'center',
    transform: interactive
      ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateZ(0)`
      : undefined,
    transition: tilt.hovered
      ? 'transform 0.14s ease-out, box-shadow 0.25s ease'
      : 'transform 0.7s var(--ease-aura), box-shadow 0.6s var(--ease-aura)',
    willChange: interactive ? 'transform' : undefined
  }

  return (
    <div
      ref={wrapRef}
      className={`${className} ${floatActive ? 'artwork-float' : ''}`}
      style={wrapperStyle}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div style={innerStyle}>
        {src ? (
          <img
            src={src}
            alt={title}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              transform: interactive && tilt.hovered ? `scale(${(1 + 0.028 * artwork3dIntensity).toFixed(3)})` : 'scale(1)',
              transition: 'transform 0.55s var(--ease-aura)'
            }}
          />
        ) : (
          <Disc3
            size={typeof size === 'number' ? Math.max(18, Math.round(size * 0.36)) : 48}
            color="rgba(255,255,255,0.55)"
            strokeWidth={1.3}
          />
        )}

        {/* Soft diagonal reflection sheen (subtle, non-gamery) */}
        {interactive && artwork3dGloss && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,${(tilt.hovered ? 0.16 : 0.06) * artwork3dIntensity}), transparent 62%)`,
              transition: tilt.hovered ? 'opacity 0.18s ease' : 'opacity 0.6s ease'
            }}
          />
        )}
      </div>
    </div>
  )
}
