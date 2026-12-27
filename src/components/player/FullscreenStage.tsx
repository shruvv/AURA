import { motion, AnimatePresence } from 'motion/react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Minimize2,
  PictureInPicture2,
  Minus,
  Plus,
  Image as ImageIcon,
  ImageOff
} from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { usePlaybackClock } from '../../hooks/usePlaybackClock'
import { useInactivity } from '../../hooks/useInactivity'
import { formatTime } from '../../engines/synchronisation/syncEngine'
import { ArtworkFrame } from './ArtworkFrame'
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

export function FullscreenStage() {
  const track = useAuraStore((s) => s.activeTrack)
  const isPlaying = useAuraStore((s) => s.isPlaying)
  const positionMs = useAuraStore((s) => s.positionMs)
  const durationMs = useAuraStore((s) => s.durationMs)
  const playbackRate = useAuraStore((s) => s.playbackRate)
  const capturedAtMs = useAuraStore((s) => s.capturedAtMs)
  const lyrics = useAuraStore((s) => s.lyrics)
  const lyricsLoading = useAuraStore((s) => s.lyricsLoading)
  const lyricsError = useAuraStore((s) => s.lyricsError)
  const settings = useAuraStore((s) => s.settings)
  const togglePlayPause = useAuraStore((s) => s.togglePlayPause)
  const nextTrack = useAuraStore((s) => s.nextTrack)
  const prevTrack = useAuraStore((s) => s.prevTrack)
  const seekTo = useAuraStore((s) => s.seekTo)
  const setFullscreen = useAuraStore((s) => s.setFullscreen)
  const toggleFloating = useAuraStore((s) => s.toggleFloating)
  const updateSettings = useAuraStore((s) => s.updateSettings)
  const refreshLyrics = useAuraStore((s) => s.refreshLyrics)
  const nudgeSyncOffset = useAuraStore((s) => s.nudgeSyncOffset)
  const getEffectiveOffsetMs = useAuraStore((s) => s.getEffectiveOffsetMs)
  const setRoute = useAuraStore((s) => s.setRoute)

  const idle = useInactivity(settings.fullscreenAutoHideSeconds, true)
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

  const progress = durationMs > 0 ? Math.max(0, Math.min(100, (snap.positionMs / durationMs) * 100)) : 0

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    seekTo(Math.round(ratio * durationMs))
  }

  return (
    <section className={`fs-stage ${idle ? 'is-idle' : ''}`}>
      {/* Auto-hiding top bar */}
      <motion.div
        className="fs-topbar"
        initial={false}
        animate={{ opacity: idle ? 0 : 1, y: idle ? -12 : 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        style={{ pointerEvents: idle ? 'none' : 'auto' }}
        aria-hidden={idle}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="brand-mark" />
          <span className="brand-word">AURA</span>
          {lyrics?.hasWordSync && (
            <span className="chip active" style={{ marginLeft: 8, fontSize: 10, padding: '2px 8px' }}>
              Word Sync
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <VisualModeSwitcher
            compact
            mode={settings.visualMode}
            onChange={(m) => updateSettings({ visualMode: m })}
          />
          {settings.visualMode === 'lyrics' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
              {STYLES.map((st) => (
                <button
                  key={st.id}
                  className={`chip ${settings.lyricStyle === st.id ? 'active' : ''}`}
                  style={{ fontSize: 11, padding: '4px 9px' }}
                  onClick={() => updateSettings({ lyricStyle: st.id })}
                >
                  {st.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => nudgeSyncOffset(-100)}
            title="Delay lyrics -100ms ([)"
          >
            <Minus size={12} /> 100ms
          </button>
          <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 46, textAlign: 'center' }}>
            {effectiveOffset >= 0 ? `+${effectiveOffset}` : effectiveOffset}ms
          </span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => nudgeSyncOffset(100)}
            title="Advance lyrics +100ms (])"
          >
            <Plus size={12} /> 100ms
          </button>
          {settings.visualMode === 'lyrics' && (
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${!settings.fullscreenShowArtwork ? 'active' : ''}`}
              onClick={() => updateSettings({ fullscreenShowArtwork: !settings.fullscreenShowArtwork })}
              title={settings.fullscreenShowArtwork ? 'Hide artwork' : 'Show artwork'}
              aria-pressed={!settings.fullscreenShowArtwork}
            >
              {settings.fullscreenShowArtwork ? <ImageOff size={13} /> : <ImageIcon size={13} />}
              {settings.fullscreenShowArtwork ? 'Hide Art' : 'Show Art'}
            </button>
          )}
          <button className="icon-btn" title="Floating lyrics" onClick={() => toggleFloating()}>
            <PictureInPicture2 size={16} />
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setFullscreen(false)}>
            <Minimize2 size={13} /> Exit (Esc)
          </button>
        </div>
      </motion.div>

      {/* Central ultrawide composition */}
      {settings.visualMode === 'ambient' ? (
        <AmbientGlowStage track={track} />
      ) : (
        <div className={`fs-body ${settings.fullscreenShowArtwork ? '' : 'no-art'}`}>
          <AnimatePresence initial={false}>
            {settings.fullscreenShowArtwork && (
              <motion.div
                key="fs-artwork"
                className="fs-art-col"
                initial={{ opacity: 0, scale: 0.94, x: -18 }}
                animate={{ opacity: 1, scale: 1, x: 0, transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, scale: 0.94, x: -18, transition: { duration: 0.24, ease: 'easeOut' } }}
              >
                <ArtworkFrame
                  src={track?.artworkUrl ?? null}
                  title={track?.title ?? 'AURA'}
                  size="clamp(160px, min(30vw, 44vh), 440px)"
                  radius={24}
                  glow
                />
                <div>
                  <h1 className="fs-track-title">{track?.title ?? 'Nothing Playing'}</h1>
                  <div className="fs-track-artist">
                    {track?.artist ?? 'Start music on YouTube Music, Spotify, or local files'}
                    {track?.album ? ` · ${track.album}` : ''}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div layout className="fs-lyrics-col" transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
            <LyricsStage
                lyrics={lyrics}
                loading={lyricsLoading}
                error={lyricsError}
                snap={snap}
                style={settings.lyricStyle}
                font={settings.lyricFont}
                fontSize={settings.lyricFontSize * (settings.fullscreenShowArtwork ? 1.26 : 1.5)}
                fontWeight={settings.lyricFontWeight}
                letterSpacing={settings.lyricLetterSpacing}
                lineHeight={settings.lyricLineHeight}
                alignment={settings.fullscreenShowArtwork ? settings.lyricAlignment : 'center'}
                onSeekLine={(ms) => seekTo(ms)}
                onRetry={() => refreshLyrics()}
                onManualSearch={() => {
                  setFullscreen(false)
                  setRoute('search')
                }}
              />
          </motion.div>
        </div>
      )}

      {/* Auto-hiding playback controls */}
      <motion.div
        className="fs-bottom"
        initial={false}
        animate={{ opacity: idle ? 0 : 1, y: idle ? 12 : 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        style={{ pointerEvents: idle ? 'none' : 'auto' }}
        aria-hidden={idle}
      >
        <div className="scrub-row" style={{ maxWidth: 680 }}>
          <span className="scrub-time">{formatTime(snap.positionMs)}</span>
          <div className="scrub-track" onClick={handleScrub}>
            <div className="scrub-rail">
              <div className="scrub-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <span className="scrub-time right">{formatTime(durationMs)}</span>
        </div>

        <div className="player-buttons" style={{ gap: 16 }}>
          <button className="icon-btn" onClick={() => prevTrack()} aria-label="Previous">
            <SkipBack size={20} />
          </button>
          <button
            className="icon-btn-primary"
            style={{ width: 48, height: 48 }}
            onClick={() => togglePlayPause()}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" style={{ marginLeft: 2 }} />}
          </button>
          <button className="icon-btn" onClick={() => nextTrack()} aria-label="Next">
            <SkipForward size={20} />
          </button>
        </div>
      </motion.div>
    </section>
  )
}
