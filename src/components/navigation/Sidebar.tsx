import {
  Home,
  AudioLines,
  Search,
  Library,
  ListMusic,
  Sparkles,
  History,
  ListOrdered,
  Settings,
  ExternalLink,
  Disc3
} from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import type { NavRoute } from '../../types/aura'

const PRIMARY_ITEMS: Array<{ id: NavRoute; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'now-playing', label: 'Now Playing', icon: AudioLines },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'visual-modes', label: 'Visual Modes', icon: Sparkles },
  { id: 'settings', label: 'Settings', icon: Settings }
]

const SECONDARY_ITEMS: Array<{ id: NavRoute; label: string; icon: typeof Home }> = [
  { id: 'recent', label: 'Recently Played', icon: History },
  { id: 'queue', label: 'Queue', icon: ListOrdered }
]

export function Sidebar() {
  const route = useAuraStore((s) => s.route)
  const setRoute = useAuraStore((s) => s.setRoute)
  const appMode = useAuraStore((s) => s.settings.appMode)
  const openCompanion = useAuraStore((s) => s.openCompanion)
  const companionOpen = useAuraStore((s) => s.companionOpen)
  const companionService = useAuraStore((s) => s.companionService)
  const spotifyConnected = useAuraStore((s) => s.spotifyStatus.connected)

  const items = appMode === 'minimal'
    ? PRIMARY_ITEMS.filter((i) => i.id !== 'visual-modes')
    : PRIMARY_ITEMS

  return (
    <aside className="aura-sidebar">
      <div className="nav-section-label">AURA</div>
      <nav className="nav-list" aria-label="Primary navigation">
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-item ${route === id ? 'active' : ''}`}
            onClick={() => setRoute(id)}
          >
            <Icon size={16} strokeWidth={1.7} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {appMode !== 'minimal' && (
        <>
          <div className="nav-section-label" style={{ paddingTop: 22 }}>Session</div>
          <nav className="nav-list" aria-label="Session navigation">
            {SECONDARY_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`nav-item ${route === id ? 'active' : ''}`}
                onClick={() => setRoute(id)}
              >
                <Icon size={16} strokeWidth={1.7} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </>
      )}

      <div className="sidebar-footer">
        <div className="nav-section-label" style={{ paddingBottom: 4 }}>Connect Source</div>
        <button
          className="companion-btn"
          onClick={() => openCompanion('ytmusic')}
          title="Open built-in YouTube Music window"
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Disc3 size={14} color={companionOpen && companionService === 'ytmusic' ? '#6ee7b7' : 'currentColor'} />
            YouTube Music
          </span>
          <ExternalLink size={12} opacity={0.6} />
        </button>
        <button
          className={`companion-btn ${spotifyConnected ? 'active' : ''}`}
          onClick={() => setRoute('settings')}
          title="Configure Spotify Connect (OAuth PKCE) or use Spotify Desktop auto-detection"
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Disc3 size={14} color={spotifyConnected ? '#6ee7b7' : 'currentColor'} />
            {spotifyConnected ? 'Spotify Connected' : 'Connect Spotify'}
          </span>
          <Settings size={12} opacity={0.6} />
        </button>
      </div>
    </aside>
  )
}
