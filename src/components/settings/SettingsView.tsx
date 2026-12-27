import { useState, type ReactNode } from 'react'
import {
  RotateCcw,
  Trash2,
  ExternalLink,
  Radio,
  ChevronDown,
  Type,
  Sparkles,
  SlidersHorizontal,
  Monitor,
  Plug,
  Keyboard
} from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'
import { useSystemAudioCapture } from '../../hooks/useMusicReactive'
import { SpotifyConnectCard } from './SpotifyConnectCard'
import {
  APPEARANCE_PRESETS,
  FX_PRESETS,
  LYRIC_FONT_CATALOG,
  type AppearancePresetId,
  type FxPresetId,
  type LyricFontOption,
  type LyricStyle
} from '../../types/aura'

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      className={`aura-toggle ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    />
  )
}

function SettingRow({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="settings-row">
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 500 }}>{label}</div>
        {hint && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{hint}</div>}
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  )
}

function AccordionSection({
  icon: Icon,
  title,
  description,
  summary,
  open,
  onToggle,
  children
}: {
  icon: typeof Type
  title: string
  description: string
  summary?: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <section className={`panel settings-accordion ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="settings-accordion-trigger"
        aria-expanded={open}
        onClick={onToggle}
      >
        <div className="settings-accordion-left">
          <div className="settings-accordion-icon">
            <Icon size={16} strokeWidth={1.7} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="settings-accordion-title">{title}</div>
            <div className="settings-accordion-desc">{description}</div>
          </div>
        </div>
        <div className="settings-accordion-right">
          {summary && <span className="settings-accordion-summary">{summary}</span>}
          <ChevronDown size={16} className="settings-accordion-chevron" />
        </div>
      </button>
      {open && <div className="settings-accordion-body">{children}</div>}
    </section>
  )
}

const PRESET_IDS: Array<Exclude<AppearancePresetId, 'custom'>> = [
  'subtle',
  'balanced',
  'artwork-focused',
  'immersive'
]

type SectionId = 'lyrics' | 'ambient' | 'fx' | 'display' | 'integrations' | 'shortcuts'

const STYLE_LABELS: Record<LyricStyle, string> = {
  'word-flow': 'Word Flow',
  pulse: 'Pulse',
  dreamscape: 'Dreamscape',
  drift: 'Drift',
  halo: 'Halo',
  kinetic: 'Kinetic',
  neon: 'Neon',
  scroll: 'Scroll',
  minimal: 'Minimal'
}

export function SettingsView() {
  const settings = useAuraStore((s) => s.settings)
  const sessions = useAuraStore((s) => s.sessions)
  const bridgeAvailable = useAuraStore((s) => s.bridgeAvailable)
  const bridgeError = useAuraStore((s) => s.bridgeError)
  const spotifyConnected = useAuraStore((s) => s.spotifyStatus.connected)
  const updateSettings = useAuraStore((s) => s.updateSettings)
  const applyAppearancePreset = useAuraStore((s) => s.applyAppearancePreset)
  const resetSettings = useAuraStore((s) => s.resetSettings)
  const selectGsmtcSession = useAuraStore((s) => s.selectGsmtcSession)
  const clearLyricsCache = useAuraStore((s) => s.clearLyricsCache)
  const openCompanion = useAuraStore((s) => s.openCompanion)
  const toggleFloating = useAuraStore((s) => s.toggleFloating)
  const floatingOpen = useAuraStore((s) => s.floatingOpen)
  const sysAudioActive = useSystemAudioCapture((s) => s.active)
  const sysAudioError = useSystemAudioCapture((s) => s.error)
  const startSysAudio = useSystemAudioCapture((s) => s.start)
  const stopSysAudio = useSystemAudioCapture((s) => s.stop)

  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>({
    lyrics: false,
    ambient: false,
    fx: false,
    display: false,
    integrations: false,
    shortcuts: false
  })

  const toggleSection = (id: SectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const allOpen = Object.values(openSections).every(Boolean)
  const setAllSections = (next: boolean) => {
    setOpenSections({
      lyrics: next,
      ambient: next,
      fx: next,
      display: next,
      integrations: next,
      shortcuts: next
    })
  }

  const isMinimal = settings.appMode === 'minimal'

  const patchAppearance = (patch: Parameters<typeof updateSettings>[0]) => {
    updateSettings({ ...patch, appearancePreset: 'custom' })
  }

  const patchFx = (patch: Parameters<typeof updateSettings>[0]) => {
    updateSettings({ ...patch, fxPreset: 'custom' })
  }

  const activeFontMeta = LYRIC_FONT_CATALOG.find((f) => f.id === settings.lyricFont)
  const fxSummary = settings.fxPreset === 'custom' ? 'Custom' : FX_PRESETS[settings.fxPreset].label
  const integrationsSummary = spotifyConnected
    ? 'Spotify Connected'
    : bridgeAvailable
      ? 'GSMTC Active'
      : 'Pending'

  return (
    <div className="view-container" style={{ maxWidth: 1020 }}>
      <div className="view-header">
        <div>
          <div className="view-eyebrow">Visuals &amp; Integration</div>
          <h1 className="view-title">Settings</h1>
          <p className="view-subtitle">All preferences save automatically to your user profile.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => resetSettings()}>
          <RotateCcw size={13} /> Reset Defaults
        </button>
      </div>

      {/* Application Mode: Standard vs Minimal (kept open on top) */}
      <section className="panel" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="view-eyebrow" style={{ marginBottom: 2 }}>Application Mode</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {isMinimal
                ? 'Minimal hides advanced sliders and secondary clutter while keeping the full AURA look.'
                : 'Standard shows every control, preset, and advanced customisation option.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className={`chip ${!isMinimal ? 'active' : ''}`}
              onClick={() => updateSettings({ appMode: 'standard' })}
            >
              Standard
            </button>
            <button
              className={`chip ${isMinimal ? 'active' : ''}`}
              onClick={() => updateSettings({ appMode: 'minimal' })}
            >
              Minimal
            </button>
          </div>
        </div>
      </section>

      {/* Dedicated Appearance Presets Strip (kept open on top) */}
      <section className="panel" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="view-eyebrow" style={{ marginBottom: 2 }}>Appearance</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Choose a quick atmosphere preset or expand Artwork &amp; Ambient below to fine-tune.
            </div>
          </div>
          {settings.appearancePreset === 'custom' && (
            <span className="chip active">Custom</span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          {PRESET_IDS.map((id) => {
            const preset = APPEARANCE_PRESETS[id]
            const active = settings.appearancePreset === id
            return (
              <button
                key={id}
                className={`style-card ${active ? 'active' : ''}`}
                style={{ padding: '14px 16px' }}
                onClick={() => applyAppearancePreset(id)}
              >
                <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 4 }}>{preset.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{preset.desc}</div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Subtle header for collapsible advanced groups */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, padding: '0 4px' }}>
        <span style={{ fontSize: 10.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
          More Settings
        </span>
        <button
          type="button"
          className="chip"
          style={{ fontSize: 11, padding: '3px 10px' }}
          onClick={() => setAllSections(!allOpen)}
        >
          {allOpen ? 'Collapse All' : 'Expand All'}
        </button>
      </div>

      <div className="settings-accordion-list">
        {/* 1. Music Integrations & Spotify */}
        <AccordionSection
          icon={Plug}
          title="Media Integrations & Spotify"
          description="Windows media detection, companion windows, and Spotify Connect OAuth"
          summary={integrationsSummary}
          open={openSections.integrations}
          onToggle={() => toggleSection('integrations')}
        >
          <SettingRow
            label="Windows Media Bridge (GSMTC)"
            hint={bridgeAvailable ? 'Active — auto-detecting Chrome, Edge, Spotify Desktop' : bridgeError || 'Starting...'}
          >
            <span className={`chip ${bridgeAvailable ? 'active' : ''}`}>
              {bridgeAvailable ? 'Connected' : 'Pending'}
            </span>
          </SettingRow>

          <SettingRow label="Preferred Media Session">
            <select
              className="style-select"
              style={{ width: '100%' }}
              value={settings.preferredGsmtcAppId ?? ''}
              onChange={(e) => selectGsmtcSession(e.target.value || null)}
            >
              <option value="">Auto (Active Playing)</option>
              {sessions.map((s) => (
                <option key={s.appId} value={s.appId}>
                  {s.label} ({s.status})
                </option>
              ))}
            </select>
          </SettingRow>

          <SettingRow label="Built-in Music Windows" hint="Isolated session for YouTube Music / YouTube.">
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => openCompanion('ytmusic')}>
                <ExternalLink size={12} /> YT Music
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => openCompanion('youtube')}>
                <ExternalLink size={12} /> YouTube
              </button>
            </div>
          </SettingRow>

          <SpotifyConnectCard />
        </AccordionSection>

        {/* 2. Lyrics Typography & Sync */}
        <AccordionSection
          icon={Type}
          title="Lyrics Typography & Sync"
          description="Presentation style, font family, spacing, alignment, sync offset, and cache"
          summary={`${STYLE_LABELS[settings.lyricStyle]} · ${activeFontMeta?.label ?? settings.lyricFont}`}
          open={openSections.lyrics}
          onToggle={() => toggleSection('lyrics')}
        >
          <div
            className={`lyrics-font-${settings.lyricFont}`}
            style={{
              padding: '14px 16px',
              margin: '14px 0 6px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid var(--border-subtle)',
              fontSize: Math.round(22 * settings.lyricFontSize),
              fontWeight: settings.lyricFontWeight,
              letterSpacing: `${settings.lyricLetterSpacing}em`,
              lineHeight: settings.lyricLineHeight,
              color: 'var(--aura-highlight)',
              textAlign: settings.lyricAlignment,
              transition: 'all 0.2s ease'
            }}
          >
            Soft horizons hum without a name
          </div>

          <SettingRow label="Presentation Style">
            <select
              className="style-select"
              style={{ width: '100%' }}
              value={settings.lyricStyle}
              onChange={(e) => updateSettings({ lyricStyle: e.target.value as LyricStyle })}
            >
              <option value="word-flow">Word Flow</option>
              <option value="pulse">Pulse</option>
              <option value="dreamscape">Dreamscape</option>
              <option value="drift">Drift</option>
              <option value="halo">Halo</option>
              <option value="kinetic">Kinetic</option>
              <option value="neon">Neon</option>
              <option value="scroll">Scroll</option>
              <option value="minimal">Minimal</option>
            </select>
          </SettingRow>

          <SettingRow label="Font Family" hint={activeFontMeta?.category ?? ''}>
            <select
              className="style-select"
              style={{ width: '100%' }}
              value={settings.lyricFont}
              onChange={(e) => updateSettings({ lyricFont: e.target.value as LyricFontOption })}
            >
              {LYRIC_FONT_CATALOG.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} — {f.category}
                </option>
              ))}
            </select>
          </SettingRow>

          <SettingRow label="Font Size" hint={`${Math.round(settings.lyricFontSize * 100)}%`}>
            <input
              type="range"
              min={0.75}
              max={1.45}
              step={0.05}
              value={settings.lyricFontSize}
              className="aura-slider"
              onChange={(e) => updateSettings({ lyricFontSize: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Font Weight" hint={`${settings.lyricFontWeight}`}>
            <input
              type="range"
              min={300}
              max={700}
              step={100}
              value={settings.lyricFontWeight}
              className="aura-slider"
              onChange={(e) => updateSettings({ lyricFontWeight: parseInt(e.target.value, 10) })}
            />
          </SettingRow>

          <SettingRow label="Letter Spacing" hint={`${settings.lyricLetterSpacing.toFixed(2)}em`}>
            <input
              type="range"
              min={-0.04}
              max={0.14}
              step={0.01}
              value={settings.lyricLetterSpacing}
              className="aura-slider"
              onChange={(e) => updateSettings({ lyricLetterSpacing: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Line Height" hint={`${settings.lyricLineHeight.toFixed(2)}`}>
            <input
              type="range"
              min={0.95}
              max={1.6}
              step={0.05}
              value={settings.lyricLineHeight}
              className="aura-slider"
              onChange={(e) => updateSettings({ lyricLineHeight: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Alignment">
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className={`chip ${settings.lyricAlignment === 'center' ? 'active' : ''}`}
                onClick={() => updateSettings({ lyricAlignment: 'center' })}
              >
                Center
              </button>
              <button
                className={`chip ${settings.lyricAlignment === 'left' ? 'active' : ''}`}
                onClick={() => updateSettings({ lyricAlignment: 'left' })}
              >
                Left
              </button>
            </div>
          </SettingRow>

          <div className="settings-subgroup-label">Sync &amp; Cache</div>

          <SettingRow label="Global Sync Offset" hint={`${settings.syncOffsetMs} ms`}>
            <input
              type="range"
              min={-3000}
              max={3000}
              step={50}
              value={settings.syncOffsetMs}
              className="aura-slider"
              onChange={(e) => updateSettings({ syncOffsetMs: parseInt(e.target.value, 10) })}
            />
          </SettingRow>

          <SettingRow label="Lyrics Cache" hint="Stored locally in userData">
            <button className="btn btn-ghost btn-sm" onClick={() => clearLyricsCache()}>
              <Trash2 size={13} /> Clear Cache
            </button>
          </SettingRow>
        </AccordionSection>

        {/* 3. Artwork, Ambient & Edge Glow */}
        <AccordionSection
          icon={SlidersHorizontal}
          title="Artwork & Ambient Fine-Tuning"
          description="Background opacity, blur, darkness, screen-edge glow, particles, and GPU saving"
          summary={`Blur ${settings.artworkBlur}px · Edge ${settings.edgeGlowEnabled ? `${Math.round(settings.edgeGlowIntensity * 100)}%` : 'Off'}`}
          open={openSections.ambient}
          onToggle={() => toggleSection('ambient')}
        >
          <div className="settings-subgroup-label">Background Artwork</div>

          <SettingRow label="Background Artwork" hint="Show enlarged album art behind lyrics">
            <Toggle
              checked={settings.bgArtworkVisible}
              onChange={(v) => patchAppearance({ bgArtworkVisible: v })}
            />
          </SettingRow>

          <SettingRow label="Artwork Opacity" hint={`${Math.round(settings.bgArtworkOpacity * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={settings.bgArtworkOpacity}
              className="aura-slider"
              onChange={(e) => patchAppearance({ bgArtworkOpacity: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Background Blur" hint={`${settings.artworkBlur} px`}>
            <input
              type="range"
              min={10}
              max={120}
              step={2}
              value={settings.artworkBlur}
              className="aura-slider"
              onChange={(e) => patchAppearance({ artworkBlur: parseInt(e.target.value, 10) })}
            />
          </SettingRow>

          <SettingRow label="Artwork Scale" hint={`${settings.bgArtworkScale.toFixed(2)}×`}>
            <input
              type="range"
              min={1}
              max={1.45}
              step={0.02}
              value={settings.bgArtworkScale}
              className="aura-slider"
              onChange={(e) => patchAppearance({ bgArtworkScale: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Ambient Glow Intensity" hint={`${Math.round(settings.backgroundIntensity * 100)}%`}>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.02}
              value={settings.backgroundIntensity}
              className="aura-slider"
              onChange={(e) => patchAppearance({ backgroundIntensity: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Background Darkness" hint={`${Math.round(settings.bgDarkness * 100)}%`}>
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.02}
              value={settings.bgDarkness}
              className="aura-slider"
              onChange={(e) => patchAppearance({ bgDarkness: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Gradient Overlay" hint={`${Math.round(settings.bgGradientOverlay * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={settings.bgGradientOverlay}
              className="aura-slider"
              onChange={(e) => patchAppearance({ bgGradientOverlay: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <div className="settings-subgroup-label">Screen-Edge Lighting</div>

          <SettingRow label="Screen-Edge Lighting" hint="Soft in-window ambient border glow">
            <Toggle checked={settings.edgeGlowEnabled} onChange={(v) => updateSettings({ edgeGlowEnabled: v })} />
          </SettingRow>

          <SettingRow label="Edge Glow Intensity" hint={`${Math.round(settings.edgeGlowIntensity * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={settings.edgeGlowIntensity}
              className="aura-slider"
              onChange={(e) => patchAppearance({ edgeGlowIntensity: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Edge Glow Thickness" hint={`${settings.edgeGlowThickness} px`}>
            <input
              type="range"
              min={18}
              max={110}
              step={2}
              value={settings.edgeGlowThickness}
              className="aura-slider"
              onChange={(e) => updateSettings({ edgeGlowThickness: parseInt(e.target.value, 10) })}
            />
          </SettingRow>

          <SettingRow label="Gentle Pulse">
            <Toggle checked={settings.edgeGlowPulse} onChange={(v) => updateSettings({ edgeGlowPulse: v })} />
          </SettingRow>

          <div className="settings-subgroup-label">Motion &amp; Performance</div>

          <SettingRow label="Atmospheric Dust">
            <Toggle checked={settings.particlesEnabled} onChange={(v) => updateSettings({ particlesEnabled: v })} />
          </SettingRow>

          <SettingRow label="Animation Speed" hint={`${settings.animationSpeed.toFixed(1)}×`}>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={settings.animationSpeed}
              className="aura-slider"
              onChange={(e) => updateSettings({ animationSpeed: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Save GPU When Unfocused">
            <Toggle
              checked={settings.reduceMotionWhenInactive}
              onChange={(v) => updateSettings({ reduceMotionWhenInactive: v })}
            />
          </SettingRow>
        </AccordionSection>

        {/* 4. Reactive Effects & 3D Artwork */}
        <AccordionSection
          icon={Sparkles}
          title="Reactive Effects & 3D Artwork"
          description="Music-reactive glow, live loopback audio capture, and parallax tilt"
          summary={sysAudioActive ? `${fxSummary} · Live FFT` : fxSummary}
          open={openSections.fx}
          onToggle={() => toggleSection('fx')}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 14, paddingBottom: 6 }}>
            {(['subtle', 'balanced', 'immersive'] as Array<Exclude<FxPresetId, 'custom'>>).map((id) => (
              <button
                key={id}
                className={`chip ${settings.fxPreset === id ? 'active' : ''}`}
                title={FX_PRESETS[id].desc}
                onClick={() => updateSettings({ ...FX_PRESETS[id].values, fxPreset: id })}
              >
                {FX_PRESETS[id].label}
              </button>
            ))}
          </div>

          <SettingRow
            label="Music-Reactive Glow"
            hint={sysAudioActive ? 'Live System Audio FFT active' : 'Real FFT on Local Audio; enable System Audio below for YT Music / Spotify'}
          >
            <Toggle checked={settings.reactiveEnabled} onChange={(v) => patchFx({ reactiveEnabled: v })} />
          </SettingRow>

          <SettingRow
            label="Live System Audio"
            hint={sysAudioError ?? 'Captures Windows loopback audio for real bass/mid/treble glow'}
          >
            <button
              className={`btn ${sysAudioActive ? 'btn-primary' : 'btn-ghost'} btn-sm`}
              onClick={() => (sysAudioActive ? stopSysAudio() : startSysAudio())}
            >
              <Radio size={12} /> {sysAudioActive ? 'Listening' : 'Enable'}
            </button>
          </SettingRow>

          <SettingRow label="Reactive Intensity" hint={`${Math.round(settings.reactiveIntensity * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={settings.reactiveIntensity}
              className="aura-slider"
              onChange={(e) => patchFx({ reactiveIntensity: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Beat-Reactive Edge Glow">
            <Toggle checked={settings.reactiveEdgeBeat} onChange={(v) => patchFx({ reactiveEdgeBeat: v })} />
          </SettingRow>

          <div className="settings-subgroup-label">3D Artwork</div>

          <SettingRow label="Subtle 3D Artwork Tilt" hint="Mouse parallax on main artwork">
            <Toggle checked={settings.artwork3dEnabled} onChange={(v) => patchFx({ artwork3dEnabled: v })} />
          </SettingRow>

          <SettingRow label="3D Depth Intensity" hint={`${Math.round(settings.artwork3dIntensity * 100)}%`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={settings.artwork3dIntensity}
              className="aura-slider"
              onChange={(e) => patchFx({ artwork3dIntensity: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <SettingRow label="Gentle Floating Motion">
            <Toggle checked={settings.artwork3dFloat} onChange={(v) => patchFx({ artwork3dFloat: v })} />
          </SettingRow>

          <SettingRow label="Soft Surface Sheen">
            <Toggle checked={settings.artwork3dGloss} onChange={(v) => patchFx({ artwork3dGloss: v })} />
          </SettingRow>
        </AccordionSection>

        {/* 5. Fullscreen & Floating Lyrics */}
        <AccordionSection
          icon={Monitor}
          title="Fullscreen & Floating Window"
          description="Cinema mode controls and translucent always-on-top lyrics overlay"
          summary={floatingOpen ? 'Floating Open' : `Auto-hide ${settings.fullscreenAutoHideSeconds}s`}
          open={openSections.display}
          onToggle={() => toggleSection('display')}
        >
          <div className="settings-subgroup-label">Fullscreen Cinema</div>

          <SettingRow label="Show Artwork in Fullscreen">
            <Toggle
              checked={settings.fullscreenShowArtwork}
              onChange={(v) => updateSettings({ fullscreenShowArtwork: v })}
            />
          </SettingRow>

          <SettingRow label="Auto-Hide Controls" hint={`${settings.fullscreenAutoHideSeconds}s idle`}>
            <input
              type="range"
              min={1.5}
              max={12}
              step={0.5}
              value={settings.fullscreenAutoHideSeconds}
              className="aura-slider"
              onChange={(e) => updateSettings({ fullscreenAutoHideSeconds: parseFloat(e.target.value) })}
            />
          </SettingRow>

          <div className="settings-subgroup-label">Floating Lyrics</div>

          <SettingRow label="Floating Lyrics Window" hint="Shortcut: Ctrl+Shift+L">
            <button className={`btn ${floatingOpen ? 'btn-primary' : 'btn-ghost'} btn-sm`} onClick={() => toggleFloating()}>
              {floatingOpen ? 'Close Floating' : 'Open Floating'}
            </button>
          </SettingRow>

          <SettingRow label="Always on Top">
            <Toggle
              checked={settings.floatingAlwaysOnTop}
              onChange={(v) => updateSettings({ floatingAlwaysOnTop: v })}
            />
          </SettingRow>

          <SettingRow label="Click-Through Mode" hint="Clicks pass through to apps behind">
            <Toggle
              checked={settings.floatingClickThrough}
              onChange={(v) => updateSettings({ floatingClickThrough: v })}
            />
          </SettingRow>

          <SettingRow label="Floating Opacity" hint={`${Math.round(settings.floatingOpacity * 100)}%`}>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.02}
              value={settings.floatingOpacity}
              className="aura-slider"
              onChange={(e) => updateSettings({ floatingOpacity: parseFloat(e.target.value) })}
            />
          </SettingRow>
        </AccordionSection>

        {/* 6. Keyboard Shortcuts */}
        <AccordionSection
          icon={Keyboard}
          title="Keyboard Shortcuts"
          description="Quick reference for playback, sync, and window hotkeys"
          open={openSections.shortcuts}
          onToggle={() => toggleSection('shortcuts')}
        >
          <div style={{ paddingTop: 12, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.9 }}>
            <div><span className="mono" style={{ color: 'var(--aura-highlight)' }}>Space</span> — Play / Pause</div>
            <div><span className="mono" style={{ color: 'var(--aura-highlight)' }}>F</span> / <span className="mono" style={{ color: 'var(--aura-highlight)' }}>Esc</span> — Toggle / Exit Fullscreen</div>
            <div><span className="mono" style={{ color: 'var(--aura-highlight)' }}>← / →</span> — Seek ±5s (hold <span className="mono">Shift</span> for ±15s)</div>
            <div><span className="mono" style={{ color: 'var(--aura-highlight)' }}>[ / ]</span> — Nudge lyrics sync ±100ms</div>
            <div><span className="mono" style={{ color: 'var(--aura-highlight)' }}>Ctrl+L</span> / <span className="mono" style={{ color: 'var(--aura-highlight)' }}>Ctrl+Shift+L</span> — Toggle Floating Lyrics (global shortcut)</div>
            <div><span className="mono" style={{ color: 'var(--aura-highlight)' }}>Ctrl+K</span> — Open Search</div>
          </div>
        </AccordionSection>
      </div>
    </div>
  )
}
