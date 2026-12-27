import {
  Play,
  Maximize2,
  Search,
  Library,
  ListMusic,
  Sparkles,
  Settings,
  ExternalLink,
  FolderOpen,
  Radio
} from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { ArtworkFrame } from '../player/ArtworkFrame'
import { VisualModeSwitcher } from '../navigation/VisualModeSwitcher'
import { buildRecentTrackKey } from '../../services/lyrics/lyricsMatcher'

export function HomeView() {
  const track = useAuraStore((s) => s.activeTrack)
  const playbackMode = useAuraStore((s) => s.playbackMode)
  const sessions = useAuraStore((s) => s.sessions)
  const recent = useAuraStore((s) => s.recent)
  const settings = useAuraStore((s) => s.settings)
  const localTracks = useAuraStore((s) => s.localTracks)
  const playlists = useAuraStore((s) => s.playlists)
  const setRoute = useAuraStore((s) => s.setRoute)
  const setFullscreen = useAuraStore((s) => s.setFullscreen)
  const updateSettings = useAuraStore((s) => s.updateSettings)
  const openCompanion = useAuraStore((s) => s.openCompanion)
  const importLocalFolder = useAuraStore((s) => s.importLocalFolder)
  const playTrack = useAuraStore((s) => s.playTrack)
  const selectGsmtcSession = useAuraStore((s) => s.selectGsmtcSession)

  const isMinimal = settings.appMode === 'minimal'

  return (
    <div className="view-container">
      {/* Clean Hero focused on Now Playing */}
      <section className="home-hero">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="view-eyebrow">
            {playbackMode === 'live' && track
              ? 'Ready to Resume'
              : playbackMode === 'local'
                ? 'Local Library'
                : 'Nothing Playing'}
          </div>
          <h1 className="view-title" style={{ fontSize: 'clamp(36px, 3.6vw, 60px)' }}>
            {track?.title ?? 'Nothing Playing'}
          </h1>
          <p className="view-subtitle" style={{ maxWidth: 520, marginTop: 0 }}>
            {track
              ? `${track.artist}${track.album ? ` · ${track.album}` : ''}`
              : 'Play YouTube Music, YouTube, Spotify, or local files to cast live album-driven lighting and synchronised lyrics.'}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
            <button className="btn btn-primary" onClick={() => setRoute('now-playing')}>
              <Play size={14} fill="currentColor" /> Now Playing
            </button>
            <button className="btn btn-ghost" onClick={() => setFullscreen(true)}>
              <Maximize2 size={14} /> Cinema Mode
            </button>
          </div>

          {!isMinimal && (
            <div style={{ marginTop: 4 }}>
              <VisualModeSwitcher
                compact
                mode={settings.visualMode}
                onChange={(m) => {
                  updateSettings({ visualMode: m })
                  setRoute('now-playing')
                }}
              />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <ArtworkFrame
            src={track?.artworkUrl ?? null}
            title={track?.title ?? 'AURA'}
            size="min(260px, 24vw)"
            radius={22}
            glow
          />
        </div>
      </section>

      {/* Primary Quick Destinations */}
      <h2 style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>
        Explore
      </h2>
      <div className="home-grid" style={{ marginBottom: 28 }}>
        <button className="style-card" onClick={() => setRoute('search')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 6, fontWeight: 500, fontSize: 15 }}>
            <Search size={15} color="var(--aura-accent)" /> Search
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Find tracks and manually match synced LRCLIB lyrics.
          </p>
        </button>

        <button className="style-card" onClick={() => setRoute('library')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 6, fontWeight: 500, fontSize: 15 }}>
            <Library size={15} color="var(--aura-accent)" /> Library
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {localTracks.length > 0 ? `${localTracks.length} local track(s) imported.` : 'Import local MP3, FLAC, WAV, or M4A music.'}
          </p>
        </button>

        <button className="style-card" onClick={() => setRoute('playlists')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 6, fontWeight: 500, fontSize: 15 }}>
            <ListMusic size={15} color="var(--aura-accent)" /> Playlists
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {playlists.length} curated collection(s) saved locally.
          </p>
        </button>

        <button className="style-card" onClick={() => setRoute('visual-modes')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 6, fontWeight: 500, fontSize: 15 }}>
            <Sparkles size={15} color="var(--aura-accent)" /> Visual Modes
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Switch stage modes, presets, and 9 lyric styles.
          </p>
        </button>

        <button className="style-card" onClick={() => setRoute('settings')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 6, fontWeight: 500, fontSize: 15 }}>
            <Settings size={15} color="var(--aura-accent)" /> Settings
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Tune typography, artwork blur, darkness, and edge glow.
          </p>
        </button>
      </div>

      {/* Grouped Music Sources Bar */}
      <section className="panel" style={{ marginBottom: 28, padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
              Sources
            </span>
            {sessions.length > 0 && (
              <span style={{ fontSize: 11.5, color: '#6ee7b7', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Radio size={12} /> {sessions.length} live
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => openCompanion('ytmusic')}>
              <ExternalLink size={12} /> YouTube Music
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => openCompanion('youtube')}>
              <ExternalLink size={12} /> YouTube
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => importLocalFolder()}>
              <FolderOpen size={12} /> Local Folder
            </button>
          </div>
        </div>

        {sessions.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
            {sessions.map((s) => (
              <button
                key={s.appId}
                className={`chip ${s.status === 'Playing' ? 'active' : ''}`}
                onClick={() => selectGsmtcSession(s.appId)}
              >
                <span className={`source-dot ${s.status === 'Playing' ? 'live' : ''}`} />
                {s.label} · {s.status}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Recently Played (only shown once the user plays something) */}
      {recent.length > 0 && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <h2 style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
              Recently Played
            </h2>
            <button className="chip" onClick={() => setRoute('recent')}>View All</button>
          </div>
          <div className="home-grid">
            {recent.slice(0, 4).map((r) => r.track).map((t) => (
              <button
                key={buildRecentTrackKey(t)}
                className="style-card"
                style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14 }}
                onClick={() => playTrack(t)}
              >
                <ArtworkFrame src={t.artworkUrl} title={t.title} size={54} radius={10} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.artist}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
