import { Play, ListPlus } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { ArtworkFrame } from '../player/ArtworkFrame'
import { buildRecentTrackKey } from '../../services/lyrics/lyricsMatcher'

function relativeTime(ts: number): string {
  const diff = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export function RecentlyPlayedView() {
  const recent = useAuraStore((s) => s.recent)
  const playTrack = useAuraStore((s) => s.playTrack)
  const addToQueue = useAuraStore((s) => s.addToQueue)

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <div className="view-eyebrow">History</div>
          <h1 className="view-title">Recently Played</h1>
        </div>
      </div>

      {recent.length === 0 ? (
        <div className="panel" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Tracks detected from YouTube Music, Spotify, or Local Library will appear here automatically.
        </div>
      ) : (
        <div className="panel">
          <div className="track-table">
            {recent.map((item) => (
              <div
                key={buildRecentTrackKey(item.track)}
                className="track-row track-row-clickable"
                role="button"
                tabIndex={0}
                aria-label={`Play ${item.track.title} by ${item.track.artist}`}
                onClick={() => playTrack(item.track)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    playTrack(item.track)
                  }
                }}
              >
                <ArtworkFrame src={item.track.artworkUrl} title={item.track.title} size={40} radius={8} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.track.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.track.artist}</div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.track.album || item.track.source}</div>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {relativeTime(item.playedAt)}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Play"
                    onClick={(e) => {
                      e.stopPropagation()
                      playTrack(item.track)
                    }}
                  >
                    <Play size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Queue"
                    onClick={(e) => {
                      e.stopPropagation()
                      addToQueue(item.track)
                    }}
                  >
                    <ListPlus size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
