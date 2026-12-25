import { useEffect, type CSSProperties } from 'react'
import { MotionConfig } from 'motion/react'
import { X } from 'lucide-react'
import { useAuraStore } from '../stores/useAuraStore'
import { paletteToCssVars } from '../engines/ambient/colorExtractor'
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts'
import { useMusicReactive } from '../hooks/useMusicReactive'
import {
  AmbientBackground
} from '../components/background/AmbientBackground'
import { EdgeGlow } from '../components/background/EdgeGlow'
import { TitleBar } from '../components/navigation/TitleBar'
import { Sidebar } from '../components/navigation/Sidebar'
import { MiniPlayerBar } from '../components/player/MiniPlayerBar'
import { FullscreenStage } from '../components/player/FullscreenStage'
import { HomeView } from '../components/views/HomeView'
import { NowPlayingView } from '../components/views/NowPlayingView'
import { SearchView } from '../components/views/SearchView'
import { LibraryView } from '../components/views/LibraryView'
import { PlaylistsView } from '../components/views/PlaylistsView'
import { VisualModesView } from '../components/views/VisualModesView'
import { RecentlyPlayedView } from '../components/views/RecentlyPlayedView'
import { QueueView } from '../components/views/QueueView'
import { SettingsView } from '../components/settings/SettingsView'

export function App() {
  const init = useAuraStore((s) => s.init)
  const route = useAuraStore((s) => s.route)
  const fullscreen = useAuraStore((s) => s.fullscreen)
  const windowFocused = useAuraStore((s) => s.windowFocused)
  const isPlaying = useAuraStore((s) => s.isPlaying)
  const playbackMode = useAuraStore((s) => s.playbackMode)
  const activeTrack = useAuraStore((s) => s.activeTrack)
  const palette = useAuraStore((s) => s.palette)
  const settings = useAuraStore((s) => s.settings)
  const statusBanner = useAuraStore((s) => s.statusBanner)
  const setBanner = useAuraStore((s) => s.setBanner)

  useKeyboardShortcuts()

  useEffect(() => {
    init()
  }, [init])

  // Apply dynamic album-derived CSS variables at root for seamless transitions
  const vars = paletteToCssVars(palette) as CSSProperties
  useEffect(() => {
    const root = document.documentElement
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, String(v))
    }
  }, [palette])

  useEffect(() => {
    if (!statusBanner) return
    const t = setTimeout(() => setBanner(null), 4600)
    return () => clearTimeout(t)
  }, [statusBanner, setBanner])

  const shouldPauseAmbient = settings.reduceMotionWhenInactive && !windowFocused

  useMusicReactive({
    enabled: settings.reactiveEnabled,
    isPlaying,
    isLocalAudio: playbackMode === 'local',
    intensity: settings.reactiveIntensity,
    edgeBeat: settings.reactiveEdgeBeat,
    paused: shouldPauseAmbient
  })

  return (
    <MotionConfig reducedMotion="user">
      <div className={`aura-shell ${fullscreen ? 'is-fullscreen' : ''}`} style={vars}>
        <AmbientBackground
          artworkUrl={activeTrack?.artworkUrl ?? null}
          artworkVisible={settings.bgArtworkVisible}
          artworkOpacity={fullscreen ? Math.min(1, settings.bgArtworkOpacity * 1.08) : settings.bgArtworkOpacity}
          artworkScale={settings.bgArtworkScale}
          intensity={fullscreen ? Math.min(1, settings.backgroundIntensity * 1.1) : settings.backgroundIntensity}
          blurPx={settings.artworkBlur}
          darkness={settings.bgDarkness}
          gradientOverlay={settings.bgGradientOverlay}
          particlesEnabled={settings.particlesEnabled}
          animationSpeed={settings.animationSpeed}
          paused={shouldPauseAmbient}
        />

        <EdgeGlow
          enabled={settings.edgeGlowEnabled}
          intensity={fullscreen ? Math.min(1, settings.edgeGlowIntensity * 1.1) : settings.edgeGlowIntensity}
          thickness={settings.edgeGlowThickness}
          pulse={settings.edgeGlowPulse}
          paused={shouldPauseAmbient}
          animationSpeed={settings.animationSpeed}
        />

        {fullscreen ? (
          <main className="aura-main">
            <FullscreenStage />
          </main>
        ) : (
          <>
            <TitleBar />
            <Sidebar />
            <main className="aura-main">
              {route === 'home' && <HomeView />}
              {route === 'now-playing' && <NowPlayingView />}
              {route === 'search' && <SearchView />}
              {route === 'library' && <LibraryView />}
              {route === 'playlists' && <PlaylistsView />}
              {route === 'visual-modes' && <VisualModesView />}
              {route === 'recent' && <RecentlyPlayedView />}
              {route === 'queue' && <QueueView />}
              {route === 'settings' && <SettingsView />}
            </main>
            <MiniPlayerBar />
          </>
        )}

        {statusBanner && (
          <div className="aura-banner" role="status">
            <span>{statusBanner}</span>
            <button className="icon-btn" style={{ width: 22, height: 22 }} onClick={() => setBanner(null)}>
              <X size={12} />
            </button>
          </div>
        )}
      </div>
    </MotionConfig>
  )
}
