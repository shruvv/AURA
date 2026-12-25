import { useEffect, useState, type CSSProperties } from 'react'
import { Play, Pause, SkipBack, SkipForward, MousePointer2, X, Maximize2 } from 'lucide-react'
import type { FloatingPayload } from '../../types/aura'
import { DEFAULT_PALETTE } from '../../types/aura'
import { paletteToCssVars } from '../../engines/ambient/colorExtractor'
import { usePlaybackClock } from '../../hooks/usePlaybackClock'

export function FloatingLyricsApp() {
  const [payload, setPayload] = useState<FloatingPayload | null>(null)
  const [opacity, setOpacity] = useState(0.86)
  const [clickThrough, setClickThrough] = useState(false)

  useEffect(() => {
    window.aura?.floating.getLatestState().then((st) => {
      if (st) {
        setPayload(st)
        setOpacity(st.opacity)
        setClickThrough(st.clickThrough)
      }
    })
    const off = window.aura?.floating.onState((st) => {
      setPayload(st)
      setOpacity(st.opacity)
      setClickThrough(st.clickThrough)
    })
    return () => {
      off?.()
    }
  }, [])

  const snap = usePlaybackClock({
    positionMs: payload?.positionMs ?? 0,
    capturedAtMs: payload?.capturedAtMs ?? Date.now(),
    isPlaying: Boolean(payload?.isPlaying),
    playbackRate: payload?.playbackRate ?? 1,
    durationMs: payload?.durationMs ?? 0,
    lyrics: payload?.lyrics ?? null,
    syncOffsetMs: payload?.syncOffsetMs ?? 0
  })

  const palette = payload?.palette ?? DEFAULT_PALETTE
  const vars = paletteToCssVars(palette) as CSSProperties
  const activeLine = snap.activeLine ?? payload?.lyrics?.lines[0] ?? null
  const nextLine =
    payload?.lyrics && snap.lineIndex >= 0 ? payload.lyrics.lines[snap.lineIndex + 1] ?? null : null
  const fontClass = `lyrics-font-${payload?.font ?? 'plus-jakarta'}`

  const toggleClickThrough = () => {
    const next = !clickThrough
    setClickThrough(next)
    window.aura?.floating.sendRemoteCommand({ type: 'set-click-through', value: next })
  }

  return (
    <div
      className="floating-shell"
      style={{
        ...vars,
        background: `rgba(${palette.rgb.deep.join(', ')}, ${Math.max(0.18, Math.min(0.95, opacity)).toFixed(2)})`,
        backdropFilter: 'blur(24px)'
      }}
    >
      <div className="floating-drag">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          {payload?.showArtwork && payload.track?.artworkUrl && (
            <img
              src={payload.track.artworkUrl}
              alt=""
              style={{ width: 24, height: 24, borderRadius: 6, objectFit: 'cover' }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {payload?.track?.title ?? 'AURA Floating Lyrics'}
            </div>
            <div style={{ fontSize: 10.5, color: 'rgba(220,218,236,0.62)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {payload?.track?.artist ?? 'Waiting for playback…'}
            </div>
          </div>
        </div>

        <div className="floating-actions">
          <button
            className="icon-btn"
            style={{ width: 24, height: 24 }}
            title="Previous"
            onClick={() => window.aura?.floating.sendRemoteCommand({ type: 'prev' })}
          >
            <SkipBack size={12} />
          </button>
          <button
            className="icon-btn"
            style={{ width: 24, height: 24 }}
            title="Play / Pause"
            onClick={() => window.aura?.floating.sendRemoteCommand({ type: 'toggle' })}
          >
            {payload?.isPlaying ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <button
            className="icon-btn"
            style={{ width: 24, height: 24 }}
            title="Next"
            onClick={() => window.aura?.floating.sendRemoteCommand({ type: 'next' })}
          >
            <SkipForward size={12} />
          </button>
          <button
            className={`icon-btn ${clickThrough ? 'active' : ''}`}
            style={{ width: 24, height: 24 }}
            title="Toggle click-through"
            onClick={toggleClickThrough}
          >
            <MousePointer2 size={12} />
          </button>
          <button
            className="icon-btn"
            style={{ width: 24, height: 24 }}
            title="Open AURA"
            onClick={() => window.aura?.floating.sendRemoteCommand({ type: 'focus-main' })}
          >
            <Maximize2 size={12} />
          </button>
          <button
            className="icon-btn"
            style={{ width: 24, height: 24 }}
            title="Close floating window"
            onClick={() => window.aura?.floating.sendRemoteCommand({ type: 'close' })}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div style={{ textAlign: 'center', padding: '6px 8px 2px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
        <div
          className={fontClass}
          style={{
            fontSize: 'clamp(16px, min(4.6vw, 18vh), 34px)',
            fontWeight: payload?.fontWeight ?? 400,
            letterSpacing: `${payload?.letterSpacing ?? -0.01}em`,
            lineHeight: payload?.lineHeight ?? 1.15,
            color: 'var(--aura-highlight)',
            textShadow: '0 0 22px rgba(var(--aura-accent-rgb), 0.45)',
            overflowWrap: 'break-word',
            textWrap: 'balance'
          }}
        >
          {activeLine
            ? activeLine.words && activeLine.words.length > 0 && snap.lineIndex >= 0
              ? activeLine.words.map((w, i) => (
                  <span
                    key={`fl-w-${i}`}
                    style={{
                      color: i <= snap.wordIndex ? 'var(--aura-highlight)' : 'rgba(255,255,255,0.42)'
                    }}
                  >
                    {w.text}
                  </span>
                ))
              : activeLine.text
            : payload?.lyrics?.instrumental
              ? 'Instrumental'
              : '♪'}
        </div>
        {nextLine && (
          <div
            className={fontClass}
            style={{
              fontSize: 15,
              color: 'rgba(235,232,248,0.42)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {nextLine.text}
          </div>
        )}
      </div>
    </div>
  )
}
