import { ArtworkFrame } from '../player/ArtworkFrame'
import type { Track } from '../../types/aura'

interface AmbientGlowStageProps {
  track: Track | null
  compact?: boolean
}

/**
 * Single cohesive glowing ambient experience centered on the album artwork.
 * Uses GPU-accelerated CSS transforms & album-palette radial halos — zero heavy shaders.
 */
export function AmbientGlowStage({ track, compact = false }: AmbientGlowStageProps) {
  const artSize = compact ? 'min(360px, 38vh)' : 'min(48vh, 480px)'

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 22 : 30,
        textAlign: 'center',
        width: '100%',
        padding: compact ? '28px 16px' : '24px'
      }}
    >
      {/* Luminous breathing halo behind artwork */}
      <div
        aria-hidden="true"
        className="aura-halo-ring"
        style={{
          position: 'absolute',
          width: compact ? 420 : 580,
          height: compact ? 420 : 580,
          borderRadius: 999,
          pointerEvents: 'none',
          background:
            'radial-gradient(circle, rgba(var(--aura-accent-rgb), calc(0.32 + var(--aura-beat-bass, 0) * 0.42)) 0%, rgba(var(--aura-dom-rgb), calc(0.24 + var(--aura-beat-mid, 0) * 0.28)) 38%, rgba(var(--aura-sec-rgb), calc(0.14 + var(--aura-beat-treble, 0) * 0.2)) 62%, transparent 76%)',
          filter: 'blur(42px)',
          transform: 'scale(calc(1 + var(--aura-beat-bass, 0) * 0.16))',
          transition: 'background 1.4s var(--ease-aura)'
        }}
      />

      <div style={{ position: 'relative', zIndex: 2 }}>
        <ArtworkFrame
          src={track?.artworkUrl ?? null}
          title={track?.title ?? 'AURA'}
          size={artSize}
          radius={26}
          glow
        />
      </div>

      <div style={{ position: 'relative', zIndex: 2, maxWidth: 640 }}>
        <div
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: compact ? 'clamp(28px, 2.6vw, 44px)' : 'clamp(36px, 3.2vw, 60px)',
            fontWeight: 400,
            lineHeight: 1.08,
            color: 'var(--text-primary)',
            textShadow: '0 0 36px rgba(var(--aura-accent-rgb), calc(0.16 + var(--aura-beat-bass, 0) * 0.28))'
          }}
        >
          {track?.title ?? 'Quiet atmosphere'}
        </div>
        <div style={{ fontSize: compact ? 14 : 17, color: 'var(--text-secondary)', marginTop: 8 }}>
          {track
            ? `${track.artist}${track.album ? ` · ${track.album}` : ''}`
            : 'Press play on YouTube Music, Spotify, or a local file to illuminate AURA'}
        </div>
      </div>
    </div>
  )
}
