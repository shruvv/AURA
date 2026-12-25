import { FilePlus2, FolderOpen, RefreshCw, Play, Trash2, ListPlus } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { ArtworkFrame } from '../player/ArtworkFrame'
import { formatTime } from '../../engines/synchronisation/syncEngine'

export function LibraryView() {
  const localTracks = useAuraStore((s) => s.localTracks)
  const localFolders = useAuraStore((s) => s.settings.localFolders)
  const activeTrack = useAuraStore((s) => s.activeTrack)
  const importLocalFiles = useAuraStore((s) => s.importLocalFiles)
  const importLocalFolder = useAuraStore((s) => s.importLocalFolder)
  const rescanLocalFolders = useAuraStore((s) => s.rescanLocalFolders)
  const playLocalTrack = useAuraStore((s) => s.playLocalTrack)
  const removeLocalTrack = useAuraStore((s) => s.removeLocalTrack)
  const addToQueue = useAuraStore((s) => s.addToQueue)

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <div className="view-eyebrow">Local Audio Files</div>
          <h1 className="view-title">Library</h1>
          <p className="view-subtitle">
            Import MP3, FLAC, WAV, OGG, M4A, or OPUS tracks with embedded artwork &amp; metadata.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" onClick={() => importLocalFolder()}>
            <FolderOpen size={14} /> Add Folder
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => importLocalFiles()}>
            <FilePlus2 size={14} /> Add Files
          </button>
          {localFolders.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={() => rescanLocalFolders()}>
              <RefreshCw size={13} /> Rescan
            </button>
          )}
        </div>
      </div>

      {localFolders.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {localFolders.map((f) => (
            <span key={f} className="chip mono" style={{ fontSize: 11 }}>
              {f}
            </span>
          ))}
        </div>
      )}

      {localTracks.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 30, marginBottom: 8 }}>
            No local tracks yet
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, maxWidth: 420, margin: '0 auto 20px' }}>
            Select a music folder or import individual files. AURA reads tags locally and automatically looks up synced lyrics from LRCLIB.
          </p>
          <button className="btn btn-primary" onClick={() => importLocalFolder()}>
            <FolderOpen size={15} /> Choose Music Folder
          </button>
        </div>
      ) : (
        <div className="panel">
          <div className="track-table">
            {localTracks.map((t) => {
              const isActive = activeTrack?.id === t.id
              return (
                <div key={t.id} className={`track-row ${isActive ? 'active' : ''}`}>
                  <ArtworkFrame src={t.artworkUrl} title={t.title} size={40} radius={8} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {t.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {t.artist}
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.album || 'Local'}
                  </div>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {t.durationMs > 0 ? formatTime(t.durationMs) : '—'}
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="icon-btn" title="Play" onClick={() => playLocalTrack(t, localTracks)}>
                      <Play size={14} />
                    </button>
                    <button className="icon-btn" title="Add to queue" onClick={() => addToQueue(t)}>
                      <ListPlus size={14} />
                    </button>
                    <button className="icon-btn" title="Remove from library" onClick={() => removeLocalTrack(t.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
