import { useState } from 'react'
import { Copy, Check, ExternalLink, LogOut, Disc3, Loader2 } from 'lucide-react'
import { useAuraStore } from '../../stores/useAuraStore'

export function SpotifyConnectCard() {
  const status = useAuraStore((s) => s.spotifyStatus)
  const setSpotifyClientId = useAuraStore((s) => s.setSpotifyClientId)
  const loginSpotify = useAuraStore((s) => s.loginSpotify)
  const logoutSpotify = useAuraStore((s) => s.logoutSpotify)

  const [clientIdInput, setClientIdInput] = useState(status.clientId || '')
  const [copied, setCopied] = useState(false)

  const effectiveClientId = clientIdInput || status.clientId

  const copyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(status.redirectUri)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard blocked
    }
  }

  const handleSaveAndConnect = async () => {
    await setSpotifyClientId(effectiveClientId.trim())
    await loginSpotify(effectiveClientId.trim())
  }

  return (
    <div
      style={{
        marginTop: 14,
        padding: 14,
        borderRadius: 14,
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Disc3 size={15} color={status.connected ? '#6ee7b7' : 'var(--aura-accent)'} />
          <span style={{ fontSize: 13.5, fontWeight: 500 }}>Spotify Connect (OAuth PKCE)</span>
        </div>
        <span className={`chip ${status.connected ? 'active' : ''}`}>
          {status.connected
            ? `Connected${status.displayName ? ` · ${status.displayName}` : ''}`
            : status.connecting
              ? 'Waiting for browser…'
              : 'Disconnected'}
        </span>
      </div>

      <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        Spotify requires a registered business entity (KYB) for public API apps. Because AURA is open-source and ships
        no client secret, you can either use <strong>Spotify Desktop / browser auto-detection (no setup)</strong> or
        connect your own free Spotify Developer App via Authorization Code with PKCE below.
      </p>

      {status.connected ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Account: <span style={{ color: 'var(--text-primary)' }}>{status.displayName ?? 'Spotify User'}</span>
            {' · '}Plan:{' '}
            <span style={{ color: status.product === 'premium' ? '#6ee7b7' : 'var(--text-primary)' }}>
              {status.product ?? 'unknown'}
            </span>
            {status.deviceName ? ` · Device: ${status.deviceName}` : ''}
          </div>
          {status.product !== 'premium' && (
            <div style={{ fontSize: 11.5, color: '#fbbf24', lineHeight: 1.45 }}>
              Spotify limits remote play/pause/skip/seek controls to Premium accounts. Track metadata, artwork, and synced lyrics still work.
            </div>
          )}
          {!status.encryptionAvailable && (
            <div style={{ fontSize: 11.5, color: '#fbbf24', lineHeight: 1.45 }}>
              OS keychain encryption is unavailable, so tokens are kept in memory for this session only.
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => logoutSpotify()}>
              <LogOut size={12} /> Disconnect Spotify
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              1. Create an app at the Spotify Developer Dashboard and add this exact Redirect URI:
            </label>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <code
                className="mono"
                style={{
                  fontSize: 11.5,
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'rgba(0,0,0,0.28)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--aura-highlight)',
                  wordBreak: 'break-all',
                  flex: 1,
                  minWidth: 200
                }}
              >
                {status.redirectUri}
              </code>
              <button type="button" className="btn btn-ghost btn-sm" onClick={copyRedirectUri}>
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => window.aura?.system.openExternal('https://developer.spotify.com/dashboard')}
              >
                <ExternalLink size={12} /> Dashboard
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }} htmlFor="aura-spotify-client-id">
              2. Paste your app&apos;s Client ID (no Client Secret needed — PKCE is used):
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                id="aura-spotify-client-id"
                type="text"
                className="aura-input mono"
                style={{ flex: 1, minWidth: 220, padding: '8px 12px', fontSize: 12 }}
                placeholder="32-character Spotify Client ID"
                value={effectiveClientId}
                onChange={(e) => setClientIdInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={status.connecting || !effectiveClientId.trim()}
                onClick={handleSaveAndConnect}
              >
                {status.connecting ? <Loader2 size={13} className="spin" /> : <Disc3 size={13} />}
                {status.connecting ? 'Connecting…' : 'Connect'}
              </button>
            </div>
          </div>
        </div>
      )}

      {status.lastError && (
        <div style={{ fontSize: 12, color: '#fca5a5', lineHeight: 1.45 }}>
          {status.lastError}
        </div>
      )}
    </div>
  )
}
