import type { CSSProperties } from 'react'
import { Music2, Loader2, RefreshCw } from 'lucide-react'
import type { LyricFontOption, LyricStyle, LyricsDocument } from '../../types/aura'
import type { SyncSnapshot } from '../../engines/synchronisation/syncEngine'
import { WordFlowStyle } from './styles/WordFlowStyle'
import { PulseStyle } from './styles/PulseStyle'
import { DreamscapeStyle } from './styles/DreamscapeStyle'
import { DriftStyle } from './styles/DriftStyle'
import { HaloStyle } from './styles/HaloStyle'
import { KineticStyle } from './styles/KineticStyle'
import { NeonStyle } from './styles/NeonStyle'
import { ScrollStyle } from './styles/ScrollStyle'
import { MinimalStyle } from './styles/MinimalStyle'

interface LyricsStageProps {
  lyrics: LyricsDocument | null
  loading: boolean
  error: string | null
  snap: SyncSnapshot
  style: LyricStyle
  font: LyricFontOption
  fontSize: number
  fontWeight?: number
  letterSpacing?: number
  lineHeight?: number
  alignment: 'center' | 'left'
  onSeekLine: (startMs: number) => void
  onRetry?: () => void
  onManualSearch?: () => void
}

export function LyricsStage({
  lyrics,
  loading,
  error,
  snap,
  style,
  font,
  fontSize,
  fontWeight = 500,
  letterSpacing = -0.015,
  lineHeight = 1.16,
  alignment,
  onSeekLine,
  onRetry,
  onManualSearch
}: LyricsStageProps) {
  const fontClass = `lyrics-font-${font}`
  const alignClass =
    style === 'kinetic'
      ? 'align-left'
      : style === 'pulse' || style === 'dreamscape' || style === 'drift' || style === 'halo'
        ? 'align-center'
        : `align-${alignment}`
  const stageStyle = {
    '--lyric-scale': fontSize,
    '--lyric-weight': fontWeight,
    '--lyric-tracking': `${letterSpacing}em`,
    '--lyric-leading': lineHeight
  } as CSSProperties

  if (loading) {
    return (
      <div className="lyrics-stage align-center" style={stageStyle}>
        <div className="lyrics-empty">
          <Loader2 size={24} className="spin" style={{ opacity: 0.7 }} />
          <div style={{ fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
            Searching synced lyrics
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="lyrics-stage align-center" style={stageStyle}>
        <div className="lyrics-empty">
          <div className="lyrics-empty-title">Lyrics unavailable</div>
          <p style={{ maxWidth: 360, fontSize: 13 }}>{error}</p>
          {onRetry && (
            <button className="btn btn-ghost btn-sm" onClick={onRetry}>
              <RefreshCw size={13} /> Retry
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!lyrics || lyrics.source === 'none') {
    return (
      <div className="lyrics-stage align-center" style={stageStyle}>
        <div className="lyrics-empty">
          <Music2 size={28} strokeWidth={1.3} opacity={0.5} />
          <div className="lyrics-empty-title">No synced lyrics found</div>
          <p style={{ maxWidth: 380, fontSize: 13 }}>
            AURA checked LRCLIB with strict title, artist, and duration matching to avoid wrong tracks.
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            {onRetry && (
              <button className="btn btn-ghost btn-sm" onClick={onRetry}>
                <RefreshCw size={13} /> Retry
              </button>
            )}
            {onManualSearch && (
              <button className="btn btn-primary btn-sm" onClick={onManualSearch}>
                Search Manually
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (lyrics.instrumental) {
    return (
      <div className="lyrics-stage align-center" style={stageStyle}>
        <div className="lyrics-empty">
          <div className="view-eyebrow">Instrumental</div>
          <div className="lyrics-empty-title">Pure atmospheric sound</div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No vocals detected for this track.</p>
        </div>
      </div>
    )
  }

  if (!lyrics.synced && lyrics.lines.length > 0) {
    return (
      <div className={`lyrics-stage align-${alignment}`} style={stageStyle}>
        <div style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
          Plain Lyrics · Unsynced
        </div>
        <div className={`lyrics-plain-scroll ${fontClass}`}>
          {lyrics.lines.map((l) => (
            <div key={l.id} className="lyrics-plain-line">
              {l.text}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className={`lyrics-stage ${alignClass}`} style={stageStyle}>
      {style === 'word-flow' && (
        <WordFlowStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'pulse' && (
        <PulseStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'dreamscape' && (
        <DreamscapeStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'drift' && (
        <DriftStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'halo' && (
        <HaloStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'kinetic' && (
        <KineticStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'neon' && (
        <NeonStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'scroll' && (
        <ScrollStyle lines={lyrics.lines} snap={snap} onSeekLine={onSeekLine} fontClass={fontClass} />
      )}
      {style === 'minimal' && (
        <MinimalStyle lines={lyrics.lines} snap={snap} fontClass={fontClass} />
      )}
    </div>
  )
}
