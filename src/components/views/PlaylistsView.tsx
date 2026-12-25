import { useState } from 'react'
import { Plus, Trash2, Play } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { ArtworkFrame } from '../player/ArtworkFrame'

export function PlaylistsView() {
  const playlists = useAuraStore((s) => s.playlists)
  const localTracks = useAuraStore((s) => s.localTracks)
  const recent = useAuraStore((s) => s.recent)
  const activeTrack = useAuraStore((s) => s.activeTrack)
  const createPlaylist = useAuraStore((s) => s.createPlaylist)
  const deletePlaylist = useAuraStore((s) => s.deletePlaylist)
  const addTrackToPlaylist = useAuraStore((s) => s.addTrackToPlaylist)
  const removeTrackFromPlaylist = useAuraStore((s) => s.removeTrackFromPlaylist)
  const playTrack = useAuraStore((s) => s.playTrack)

  const [name, setName] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id ?? null)

  const allKnownTracks = new Map([
    ...localTracks.map((t) => [t.id, t] as const),
    ...recent.map((r) => [r.track.id, r.track] as const),
    ...(activeTrack ? [[activeTrack.id, activeTrack] as const] : [])
  ])

  const selected = playlists.find((p) => p.id === selectedId) ?? playlists[0] ?? null

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    createPlaylist(name.trim())
    setName('')
  }

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <div className="view-eyebrow">Curated Moods</div>
          <h1 className="view-title">Playlists</h1>
        </div>
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="aura-input"
            style={{ width: 230, padding: '8px 14px' }}
            placeholder="New playlist name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn btn-primary btn-sm" type="submit">
            <Plus size={14} /> Create
          </button>
        </form>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) minmax(0, 1fr)', gap: 22 }}>
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {playlists.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No playlists yet.</p>
          ) : (
            playlists.map((pl) => (
              <div
                key={pl.id}
                onClick={() => setSelectedId(pl.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  background: selected?.id === pl.id ? 'rgba(var(--aura-accent-rgb), 0.14)' : 'transparent'
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: 13.5 }}>{pl.name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{pl.trackIds.length} tracks</div>
                </div>
                <button
                  className="icon-btn"
                  style={{ width: 28, height: 28 }}
                  onClick={(e) => {
                    e.stopPropagation()
                    deletePlaylist(pl.id)
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="panel">
          {!selected ? (
            <p style={{ color: 'var(--text-secondary)' }}>Select or create a playlist.</p>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <div>
                  <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 30, fontWeight: 400 }}>{selected.name}</h2>
                  {selected.description && (
                    <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{selected.description}</p>
                  )}
                </div>
                {activeTrack && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => addTrackToPlaylist(selected.id, activeTrack.id)}
                  >
                    <Plus size={13} /> Add Current Track
                  </button>
                )}
              </div>

              {selected.trackIds.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  This playlist is empty. Play a track and click &ldquo;Add Current Track&rdquo;.
                </p>
              ) : (
                <div className="track-table">
                  {selected.trackIds.map((id) => {
                    const t = allKnownTracks.get(id)
                    if (!t) return null
                    return (
                      <div key={id} className="track-row">
                        <ArtworkFrame src={t.artworkUrl} title={t.title} size={38} radius={8} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 500 }}>{t.title}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t.artist}</div>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.album || t.source}</div>
                        <span />
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="icon-btn" onClick={() => playTrack(t)}>
                            <Play size={14} />
                          </button>
                          <button
                            className="icon-btn"
                            onClick={() => removeTrackFromPlaylist(selected.id, id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
