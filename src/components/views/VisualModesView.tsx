import { AlignLeft, Sparkles, Maximize2 } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { APPEARANCE_PRESETS, type AppearancePresetId, type LyricStyle, type VisualMode } from '../../types/aura'

const VISUAL_MODES: Array<{
  id: VisualMode
  title: string
  desc: string
  icon: typeof AlignLeft
}> = [
  {
    id: 'lyrics',
    title: 'Lyrics',
    desc: 'Default ambient stage with word-by-word and line-synced lyrics.',
    icon: AlignLeft
  },
  {
    id: 'ambient',
    title: 'Ambient Glow',
    desc: 'One cohesive glowing ambient experience with flowing gradients and soft artwork halo.',
    icon: Sparkles
  }
]

const LYRIC_STYLES: Array<{ id: LyricStyle; name: string; desc: string }> = [
  { id: 'word-flow', name: 'Word Flow', desc: 'Progressive word-by-word fade and glide with subtle active glow.' },
  { id: 'pulse', name: 'Pulse', desc: 'Luminous hero typography with soft blur transitions and musical intensity pulse.' },
  { id: 'dreamscape', name: 'Dreamscape', desc: 'Atmospheric drifting glow with ambient colour blending and smooth dissolves.' },
  { id: 'drift', name: 'Drift', desc: 'Weightless 5-line floating parallax horizon with alternating horizontal glide.' },
  { id: 'halo', name: 'Halo', desc: 'Suspended luminous phrase framed by a breathing ambient aura bloom.' },
  { id: 'kinetic', name: 'Kinetic', desc: 'Controlled sliding, scaling, and dynamic word emphasis with index rule.' },
  { id: 'neon', name: 'Neon', desc: 'Luminous album-tinted multi-layer atmospheric glow.' },
  { id: 'scroll', name: 'Scroll', desc: 'Smooth vertical stream with full clickable song context.' },
  { id: 'minimal', name: 'Minimal', desc: 'Quiet single-line listening canvas.' }
]

const PRESET_ORDER: Array<Exclude<AppearancePresetId, 'custom'>> = [
  'subtle',
  'balanced',
  'artwork-focused',
  'immersive'
]

export function VisualModesView() {
  const settings = useAuraStore((s) => s.settings)
  const updateSettings = useAuraStore((s) => s.updateSettings)
  const applyAppearancePreset = useAuraStore((s) => s.applyAppearancePreset)
  const setRoute = useAuraStore((s) => s.setRoute)
  const setFullscreen = useAuraStore((s) => s.setFullscreen)

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <div className="view-eyebrow">Stage &amp; Atmosphere</div>
          <h1 className="view-title">Ambient Experience</h1>
          <p className="view-subtitle">
            One cohesive glowing ambient stage paired with 9 lyric styles.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary btn-sm" onClick={() => setFullscreen(true)}>
            <Maximize2 size={13} /> Open Fullscreen
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setRoute('settings')}>
            Settings
          </button>
        </div>
      </div>

      <h2 style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>
        Stage View
      </h2>
      <div className="home-grid" style={{ marginBottom: 30 }}>
        {VISUAL_MODES.map(({ id, title, desc, icon: Icon }) => {
          const active = settings.visualMode === id
          return (
            <button
              key={id}
              className={`style-card ${active ? 'active' : ''}`}
              onClick={() => {
                updateSettings({ visualMode: id })
                setRoute('now-playing')
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500, fontSize: 15 }}>
                  <Icon size={16} color={active ? 'var(--aura-accent)' : 'currentColor'} />
                  {title}
                </span>
                {active && <span className="chip active" style={{ fontSize: 10, padding: '2px 8px' }}>Active</span>}
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{desc}</p>
            </button>
          )
        })}
      </div>

      <h2 style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>
        Ambient Atmosphere Presets
      </h2>
      <div className="home-grid" style={{ marginBottom: 30 }}>
        {PRESET_ORDER.map((id) => {
          const p = APPEARANCE_PRESETS[id]
          const active = settings.appearancePreset === id
          return (
            <button
              key={id}
              className={`style-card ${active ? 'active' : ''}`}
              onClick={() => applyAppearancePreset(id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontWeight: 500, fontSize: 15 }}>{p.label}</span>
                {active && <span className="chip active" style={{ fontSize: 10, padding: '2px 8px' }}>Active</span>}
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{p.desc}</p>
            </button>
          )
        })}
      </div>

      <h2 style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>
        Lyric Styles
      </h2>
      <div className="home-grid">
        {LYRIC_STYLES.map((st) => (
          <button
            key={st.id}
            className={`style-card ${settings.lyricStyle === st.id ? 'active' : ''}`}
            onClick={() => {
              updateSettings({ lyricStyle: st.id, visualMode: 'lyrics' })
              setRoute('now-playing')
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Sparkles size={13} color="var(--aura-accent)" />
              <span style={{ fontFamily: "'Plus Jakarta Sans', var(--font-sans)", fontWeight: 600, fontSize: 19, letterSpacing: '-0.02em' }}>{st.name}</span>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{st.desc}</p>
          </button>
        ))}
      </div>
    </div>
  )
}
