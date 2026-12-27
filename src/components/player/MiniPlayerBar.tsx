import { useRef } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Maximize2,
  PictureInPicture2,
  Volume2,
  Volume1,
  VolumeX
} from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { usePlaybackClock } from '../../hooks/usePlaybackClock'
import { formatTime } from '../../engines/synchronisation/syncEngine'
import { ArtworkFrame } from './ArtworkFrame'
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

export function MiniPlayerBar() {
  const track = useAuraStore((s) => s.activeTrack)
  const isPlaying = useAuraStore((s) => s.isPlaying)
  const positionMs = useAuraStore((s) => s.positionMs)
  const durationMs = useAuraStore((s) => s.durationMs)
  const playbackRate = useAuraStore((s) => s.playbackRate)
  const capturedAtMs = useAuraStore((s) => s.capturedAtMs)
  const playbackMode = useAuraStore((s) => s.playbackMode)
  const sourceKind = useAuraStore((s) => s.sourceKind)
  const companionOpen = useAuraStore((s) => s.companionOpen)
  const controls = useAuraStore((s) => s.controls)
  const lyrics = useAuraStore((s) => s.lyrics)
  const settings = useAuraStore((s) => s.settings)
  const floatingOpen = useAuraStore((s) => s.floatingOpen)
  const togglePlayPause = useAuraStore((s) => s.togglePlayPause)
  const nextTrack = useAuraStore((s) => s.nextTrack)
  const prevTrack = useAuraStore((s) => s.prevTrack)
  const seekTo = useAuraStore((s) => s.seekTo)
  const updateSettings = useAuraStore((s) => s.updateSettings)
  const toggleFloating = useAuraStore((s) => s.toggleFloating)
  const setFullscreen = useAuraStore((s) => s.setFullscreen)
  const setRoute = useAuraStore((s) => s.setRoute)
  const getEffectiveOffsetMs = useAuraStore((s) => s.getEffectiveOffsetMs)

  const snap = usePlaybackClock({
    positionMs,
    capturedAtMs,
    isPlaying,
    playbackRate,
    durationMs,
    lyrics,
    syncOffsetMs: getEffectiveOffsetMs()
  })

  const lastNonZeroVolumeRef = useRef(settings.volume > 0 ? settings.volume : 0.82)
  const progress = durationMs > 0 ? Math.max(0, Math.min(100, (snap.positionMs / durationMs) * 100)) : 0

  const volumePct = Math.round(Math.max(0, Math.min(1, settings.volume)) * 100)
  const isGsmtcActive = playbackMode === 'live' && sourceKind === 'gsmtc'
  const isSpotifyUnsupported = playbackMode === 'live' && sourceKind === 'spotify' && controls.canVolume === false
  const isCompanionReady = playbackMode === 'live' && sourceKind === 'companion' && companionOpen
  const volumeSupported =
    playbackMode === 'local' ||
    isCompanionReady ||
    (playbackMode === 'live' && sourceKind === 'spotify' && !isSpotifyUnsupported) ||
    (playbackMode === 'live' && sourceKind === 'none')
  const volumeDisabledReason = isGsmtcActive
    ? 'External Windows media apps manage their own volume'
    : isSpotifyUnsupported
      ? 'Spotify volume control requires Spotify Premium and a supported device'
      : `Volume (${volumePct}%)`

  const VolumeIcon = volumePct === 0 ? VolumeX : volumePct < 50 ? Volume1 : Volume2

  const handleVolumeChange = (nextVal: number) => {
    const clamped = Math.max(0, Math.min(1, nextVal))
    if (clamped > 0) lastNonZeroVolumeRef.current = clamped
    updateSettings({ volume: clamped })
  }

  const handleMuteToggle = () => {
    if (!volumeSupported) return
    if (volumePct === 0) {
      updateSettings({ volume: lastNonZeroVolumeRef.current > 0 ? lastNonZeroVolumeRef.current : 0.82 })
    } else {
      lastNonZeroVolumeRef.current = settings.volume
      updateSettings({ volume: 0 })
    }
  }

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    seekTo(Math.round(ratio * durationMs))
  }

  return (
    <footer className="aura-player">
      {/* Track Info */}
      <div className="player-track" onClick={() => setRoute('now-playing')}>
        <ArtworkFrame src={track?.artworkUrl ?? null} title={track?.title ?? 'No track'} size={50} radius={10} />
        <div className="player-meta">
          <div className="player-title">{track ? track.title : 'Nothing playing'}</div>
          <div className="player-artist">
            {track ? track.artist : 'Play YT Music, Spotify, or local audio'}
          </div>
        </div>
      </div>

      {/* Transport & Timeline */}
      <div className="player-center">
        <div className="player-buttons">
          <button className="icon-btn" aria-label="Previous" onClick={() => prevTrack()}>
            <SkipBack size={17} />
          </button>
          <button className="icon-btn-primary" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={() => togglePlayPause()}>
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />}
          </button>
          <button className="icon-btn" aria-label="Next" onClick={() => nextTrack()}>
            <SkipForward size={17} />
          </button>
        </div>

        <div className="scrub-row">
          <span className="scrub-time">{formatTime(snap.positionMs)}</span>
          <div className="scrub-track" onClick={handleScrub} role="slider" aria-label="Playback position">
            <div className="scrub-rail">
              <div className="scrub-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <span className="scrub-time right">{formatTime(durationMs)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="player-right">
        <div
          className={`player-volume ${volumeSupported ? '' : 'is-disabled'}`}
          title={volumeDisabledReason}
        >
          <button
            type="button"
            className="icon-btn player-volume-btn"
            aria-label={volumePct === 0 ? 'Unmute' : 'Mute'}
            disabled={!volumeSupported}
            onClick={handleMuteToggle}
          >
            <VolumeIcon size={15} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={settings.volume}
            disabled={!volumeSupported}
            className="aura-slider player-volume-slider"
            style={{ '--vol-pct': `${volumePct}%` } as React.CSSProperties}
            aria-label="Volume"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={volumePct}
            aria-valuetext={`${volumePct}%`}
            onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
          />
        </div>

        <select
          className="style-select"
          value={settings.lyricStyle}
          aria-label="Lyric presentation style"
          onChange={(e) => updateSettings({ lyricStyle: e.target.value as LyricStyle })}
        >
          {STYLES.map((st) => (
            <option key={st.id} value={st.id}>
              {st.label}
            </option>
          ))}
        </select>

        <button
          className={`icon-btn ${floatingOpen ? 'active' : ''}`}
          title="Floating lyrics window (Ctrl+Shift+L)"
          aria-label="Floating lyrics"
          onClick={() => toggleFloating()}
        >
          <PictureInPicture2 size={16} />
        </button>

        <button
          className="icon-btn"
          title="Cinematic fullscreen (F)"
          aria-label="Fullscreen mode"
          onClick={() => setFullscreen(true)}
        >
          <Maximize2 size={15} />
        </button>
      </div>
    </footer>
  )
}
