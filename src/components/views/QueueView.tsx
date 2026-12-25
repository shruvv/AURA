import { ArrowUp, ArrowDown, Trash2, Play } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { ArtworkFrame } from '../player/ArtworkFrame'

export function QueueView() {
  const activeTrack = useAuraStore((s) => s.activeTrack)
  const queue = useAuraStore((s) => s.queue)
  const playTrack = useAuraStore((s) => s.playTrack)
  const removeFromQueue = useAuraStore((s) => s.removeFromQueue)
  const moveQueueItem = useAuraStore((s) => s.moveQueueItem)
  const clearQueue = useAuraStore((s) => s.clearQueue)

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <div className="view-eyebrow">Up Next</div>
          <h1 className="view-title">Queue</h1>
        </div>
        {queue.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={() => clearQueue()}>
            Clear Queue
          </button>
        )}
      </div>

      {activeTrack && (
        <div className="panel" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <ArtworkFrame src={activeTrack.artworkUrl} title={activeTrack.title} size={56} radius={12} glow />
          <div>
            <div style={{ fontSize: 10.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--aura-accent)' }}>
              Now Playing
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 26, lineHeight: 1.1 }}>{activeTrack.title}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{activeTrack.artist}</div>
          </div>
        </div>
      )}

      <div className="panel">
        {queue.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
            Your queue is empty. Note that external players (Spotify / YouTube Music) also manage their own queues natively.
          </p>
        ) : (
          <div className="track-table">
            {queue.map((t, idx) => (
              <div key={`${t.id}-${idx}`} className="track-row">
                <ArtworkFrame src={t.artworkUrl} title={t.title} size={38} radius={8} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{t.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t.artist}</div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.source}</div>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  #{idx + 1}
                </span>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button
                    className="icon-btn"
                    title="Move up"
                    disabled={idx === 0}
                    onClick={() => moveQueueItem(idx, idx - 1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    className="icon-btn"
                    title="Move down"
                    disabled={idx === queue.length - 1}
                    onClick={() => moveQueueItem(idx, idx + 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    className="icon-btn"
                    title="Play now"
                    onClick={() => {
                      removeFromQueue(idx)
                      playTrack(t)
                    }}
                  >
                    <Play size={13} />
                  </button>
                  <button className="icon-btn" title="Remove" onClick={() => removeFromQueue(idx)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
