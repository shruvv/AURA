import { Minus, Plus, RefreshCw, Maximize2, PictureInPicture2, Search } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { usePlaybackClock } from '../../hooks/usePlaybackClock'
import { ArtworkFrame } from '../player/ArtworkFrame'
import { LyricsStage } from '../lyrics/LyricsStage'
import { VisualModeSwitcher } from '../navigation/VisualModeSwitcher'
import { AmbientGlowStage } from '../background/AmbientGlowStage'
import type { LyricStyle } from '../../types/aura'

const STYLES: Array<{ id: LyricStyle; label: string }> = [
  { id: 'word-flow', label: 'Word Flow' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'dreamscape', label: 'Dreamscape' },
  { id: 'drift', label: 'Drift' },
  { id: 'halo', label: 'Halo' },
  { id: 'kinetic', label: 'Kinetic' },
  { id: 'neon', label: 'Neon' },
  { id: 'scroll', label: 'Scroll' },
  { id: 'minimal', label: 'Minimal' }
]

export function NowPlayingView() {
  const track = useAuraStore((s) => s.activeTrack)
  const isPlaying = useAuraStore((s) => s.isPlaying)
  const positionMs = useAuraStore((s) => s.positionMs)
  const durationMs = useAuraStore((s) => s.durationMs)
  const playbackRate = useAuraStore((s) => s.playbackRate)
  const capturedAtMs = useAuraStore((s) => s.capturedAtMs)
  const lyrics = useAuraStore((s) => s.lyrics)
  const lyricsLoading = useAuraStore((s) => s.lyricsLoading)
  const lyricsError = useAuraStore((s) => s.lyricsError)
  const palette = useAuraStore((s) => s.palette)
  const settings = useAuraStore((s) => s.settings)
  const playbackMode = useAuraStore((s) => s.playbackMode)
  const seekTo = useAuraStore((s) => s.seekTo)
  const updateSettings = useAuraStore((s) => s.updateSettings)
  const refreshLyrics = useAuraStore((s) => s.refreshLyrics)
  const nudgeSyncOffset = useAuraStore((s) => s.nudgeSyncOffset)
  const setSyncOffsetForCurrent = useAuraStore((s) => s.setSyncOffsetForCurrent)
  const getEffectiveOffsetMs = useAuraStore((s) => s.getEffectiveOffsetMs)
  const setFullscreen = useAuraStore((s) => s.setFullscreen)
  const toggleFloating = useAuraStore((s) => s.toggleFloating)
  const setRoute = useAuraStore((s) => s.setRoute)

  const effectiveOffset = getEffectiveOffsetMs()
  const snap = usePlaybackClock({
    positionMs,
    capturedAtMs,
    isPlaying,
    playbackRate,
    durationMs,
    lyrics,
    syncOffsetMs: effectiveOffset
  })

  const sourceBadge =
    lyrics?.source === 'lrclib-word'
      ? 'LRCLIB · Word Sync'
      : lyrics?.source === 'lrclib-lrc'
        ? 'LRCLIB · Line Sync'
        : lyrics?.source === 'lrclib-plain'
          ? 'LRCLIB · Plain'
          : lyrics?.source === 'demo'
            ? 'Preview · Word Sync'
            : 'No Match'

  const isMinimal = settings.appMode === 'minimal'

  return (
    <div className="view-container">
      <div className="now-playing-split">
        {/* Left: Artwork & metadata + sync panel */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 22 }}>
          <ArtworkFrame
            src={track?.artworkUrl ?? null}
            title={track?.title ?? 'Nothing Playing'}
            size="min(360px, 28vw)"
            radius={22}
            glow
          />

          <div style={{ maxWidth: 420 }}>
            <div className="view-eyebrow" style={{ marginBottom: 4 }}>
              {playbackMode === 'local' ? 'Local Audio' : track ? 'Live Session' : 'Nothing Playing'}
            </div>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 2.5vw, 42px)', fontWeight: 400, lineHeight: 1.08 }}>
              {track?.title ?? 'Nothing Playing'}
            </h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: 6, fontSize: 14.5 }}>
              {track?.artist ?? 'Start music on YouTube Music, Spotify, or local files'}
              {track?.album ? ` · ${track.album}` : ''}
            </p>
          </div>

          {!isMinimal && (
            <>
              {/* Extracted Palette Swatches */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {[palette.dominant, palette.secondary, palette.tertiary, palette.accent].map((hex, i) => (
                  <span
                    key={`${hex}-${i}`}
                    title={hex}
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 99,
                      background: hex,
                      boxShadow: `0 0 12px ${hex}88`,
                      border: '1px solid rgba(255,255,255,0.22)'
                    }}
                  />
                ))}
              </div>

              {/* Quick sync & action bar */}
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                <span className="chip active">{sourceBadge}</span>
                <button className="chip" onClick={() => setFullscreen(true)}>
                  <Maximize2 size={12} /> Fullscreen
                </button>
                <button className="chip" onClick={() => toggleFloating()}>
                  <PictureInPicture2 size={12} /> Float
                </button>
              </div>

              <div
                className="panel"
                style={{
                  width: '100%',
                  maxWidth: 360,
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  Sync
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => nudgeSyncOffset(-100)} title="Delay -100ms">
                    <Minus size={13} />
                  </button>
                  <button
                    className="mono"
                    style={{ fontSize: 12, minWidth: 58, color: 'var(--text-primary)' }}
                    onClick={() => setSyncOffsetForCurrent(0)}
                    title="Reset offset"
                  >
                    {effectiveOffset >= 0 ? `+${effectiveOffset}` : effectiveOffset}ms
                  </button>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => nudgeSyncOffset(100)} title="Advance +100ms">
                    <Plus size={13} />
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => refreshLyrics()} title="Refetch lyrics">
                    <RefreshCw size={13} />
                  </button>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setRoute('search')} title="Find different lyrics">
                    <Search size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Stage switcher + Lyrics / Ambient Glow */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0, alignItems: settings.visualMode === 'ambient' ? 'center' : 'stretch' }}>
          {!isMinimal && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, justifyContent: settings.lyricAlignment === 'center' || settings.visualMode === 'ambient' ? 'center' : 'space-between' }}>
              <VisualModeSwitcher
                mode={settings.visualMode}
                onChange={(m) => updateSettings({ visualMode: m })}
              />
              {settings.visualMode === 'lyrics' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {STYLES.map((st) => (
                    <button
                      key={st.id}
                      className={`chip ${settings.lyricStyle === st.id ? 'active' : ''}`}
                      onClick={() => updateSettings({ lyricStyle: st.id })}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {settings.visualMode === 'ambient' ? (
            <AmbientGlowStage track={track} compact />
          ) : (
            <LyricsStage
              lyrics={lyrics}
              loading={lyricsLoading}
              error={lyricsError}
              snap={snap}
              style={settings.lyricStyle}
              font={settings.lyricFont}
              fontSize={settings.lyricFontSize}
              fontWeight={settings.lyricFontWeight}
              letterSpacing={settings.lyricLetterSpacing}
              lineHeight={settings.lyricLineHeight}
              alignment={settings.lyricAlignment}
              onSeekLine={(ms) => seekTo(ms)}
              onRetry={() => refreshLyrics()}
              onManualSearch={() => setRoute('search')}
            />
          )}
        </div>
      </div>
    </div>
  )
}
