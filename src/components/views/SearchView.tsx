import { useState } from 'react'
import { Search as SearchIcon, ExternalLink, Loader2, Check, Play } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { formatTime } from '../../engines/synchronisation/syncEngine'
import type { LyricsSearchResult } from '../../types/aura'

export function SearchView() {
  const activeTrack = useAuraStore((s) => s.activeTrack)
  const localTracks = useAuraStore((s) => s.localTracks)
  const openCompanion = useAuraStore((s) => s.openCompanion)
  const applyManualLyrics = useAuraStore((s) => s.applyManualLyrics)
  const playLocalTrack = useAuraStore((s) => s.playLocalTrack)
  const setRoute = useAuraStore((s) => s.setRoute)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<LyricsSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const q = query.trim() || (activeTrack ? `${activeTrack.artist} ${activeTrack.title}`.trim() : '')
    if (!q || !window.aura?.lyrics) return
    setQuery(q)
    setSearching(true)
    setSearched(true)
    try {
      const list = await window.aura.lyrics.search(q)
      setResults(list)
    } finally {
      setSearching(false)
    }
  }

  const localMatches = query.trim()
    ? localTracks.filter((t) =>
        `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : []

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <div className="view-eyebrow">Discovery &amp; Matching</div>
          <h1 className="view-title">Search</h1>
          <p className="view-subtitle">
            Find tracks on YouTube Music, filter local files, or manually match LRCLIB lyrics.
          </p>
        </div>
      </div>

      <form onSubmit={runSearch} style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <SearchIcon
            size={16}
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', opacity: 0.45 }}
          />
          <input
            type="search"
            className="aura-input"
            style={{ paddingLeft: 42 }}
            placeholder={
              activeTrack ? `Search lyrics or tracks (e.g. ${activeTrack.artist} ${activeTrack.title})` : 'Search song or artist...'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={searching}>
          {searching ? <Loader2 size={14} className="spin" /> : <SearchIcon size={14} />}
          Search LRCLIB
        </button>
      </form>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 28 }}>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => openCompanion('ytmusic', query.trim() || activeTrack?.title || '')}
        >
          <ExternalLink size={13} /> Search YouTube Music
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => openCompanion('youtube', query.trim() || activeTrack?.title || '')}
        >
          <ExternalLink size={13} /> Search YouTube
        </button>
      </div>

      {localMatches.length > 0 && (
        <section className="panel" style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>
            Local Library Matches
          </div>
          <div className="track-table">
            {localMatches.map((t) => (
              <div key={t.id} className="track-row">
                <button className="icon-btn" onClick={() => playLocalTrack(t)}>
                  <Play size={14} />
                </button>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{t.artist}</div>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {t.durationMs > 0 ? formatTime(t.durationMs) : '—'}
                </span>
                <span className="chip">Local</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {searched && (
        <section className="panel">
          <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 14 }}>
            LRCLIB Lyrics Results ({results.length})
          </div>

          {results.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
              {searching ? 'Searching LRCLIB...' : 'No matches found. Try a shorter song title or remove featured artists.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {results.map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 500, fontSize: 14 }}>
                      {r.trackName}
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}> — {r.artistName}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {r.albumName || 'Single'} · {formatTime((r.duration || 0) * 1000)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span className={`chip ${r.hasWordSync || r.syncedLyrics ? 'active' : ''}`}>
                      {r.instrumental ? 'Instrumental' : r.hasWordSync ? 'Word Sync' : r.syncedLyrics ? 'Synced' : 'Plain'}
                    </span>
                    {activeTrack && (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          await applyManualLyrics(r)
                          setRoute('now-playing')
                        }}
                      >
                        <Check size={13} /> Use for Current
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
