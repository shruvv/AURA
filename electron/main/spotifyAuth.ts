import { app, safeStorage, shell } from 'electron'
import { randomBytes } from 'crypto'
import { createServer, type Server } from 'http'
import { readFile, writeFile, unlink, mkdir } from 'fs/promises'
import { join } from 'path'
import {
  SPOTIFY_LOOPBACK_HOST,
  SPOTIFY_LOOPBACK_PORT,
  SPOTIFY_REDIRECT_URI,
  base64UrlEncode,
  generatePkcePair,
  isValidSpotifyClientId
} from './spotifyPkce'

export {
  SPOTIFY_LOOPBACK_HOST,
  SPOTIFY_LOOPBACK_PORT,
  SPOTIFY_REDIRECT_URI,
  generatePkcePair,
  isValidSpotifyClientId
}

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize'
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token'

// Minimal read + playback control scopes required by AURA
export const SPOTIFY_SCOPES = [
  'user-read-private',
  'user-read-playback-state',
  'user-read-currently-playing',
  'user-modify-playback-state'
].join(' ')

export interface SpotifyTokenBundle {
  accessToken: string
  refreshToken: string | null
  expiresAtMs: number
  scope: string
  clientId: string
}

const TOKEN_FILE = () => join(app.getPath('userData'), 'spotify-tokens.bin')

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderCallbackPage(title: string, message: string, isError = false): string {
  const accent = isError ? '#f87171' : '#a991e8'
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>AURA — Spotify</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#09090f; color:#f4f2fa; font-family:system-ui,-apple-system,Segoe UI,sans-serif; }
    .card { max-width:420px; padding:32px; border-radius:20px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); text-align:center; }
    .dot { width:10px; height:10px; border-radius:99px; background:${accent}; margin:0 auto 14px; box-shadow:0 0 18px ${accent}; }
    h1 { font-size:20px; margin:0 0 10px; }
    p { font-size:14px; line-height:1.5; color:rgba(220,216,236,0.78); margin:0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="dot"></div>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
  </div>
</body>
</html>`
}

export class SpotifyAuthManager {
  private tokens: SpotifyTokenBundle | null = null
  private activeServer: Server | null = null
  private refreshInFlight: Promise<SpotifyTokenBundle | null> | null = null

  public isEncryptionAvailable(): boolean {
    try {
      return safeStorage.isEncryptionAvailable()
    } catch {
      return false
    }
  }

  public getTokens(): SpotifyTokenBundle | null {
    return this.tokens
  }

  public async loadTokens(): Promise<SpotifyTokenBundle | null> {
    if (!this.isEncryptionAvailable()) {
      return null
    }
    try {
      const encrypted = await readFile(TOKEN_FILE())
      const raw = safeStorage.decryptString(encrypted)
      const parsed = JSON.parse(raw) as Partial<SpotifyTokenBundle>
      if (
        parsed &&
        typeof parsed.accessToken === 'string' &&
        typeof parsed.expiresAtMs === 'number' &&
        typeof parsed.clientId === 'string'
      ) {
        this.tokens = {
          accessToken: parsed.accessToken,
          refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : null,
          expiresAtMs: parsed.expiresAtMs,
          scope: typeof parsed.scope === 'string' ? parsed.scope : SPOTIFY_SCOPES,
          clientId: parsed.clientId
        }
        return this.tokens
      }
    } catch {
      // No saved tokens or decryption failed after OS profile change
    }
    return null
  }

  private async saveTokens(bundle: SpotifyTokenBundle): Promise<void> {
    this.tokens = bundle
    if (!this.isEncryptionAvailable()) {
      // Never write plaintext tokens to disk; keep in-memory only for this session.
      return
    }
    try {
      await mkdir(app.getPath('userData'), { recursive: true })
      const encrypted = safeStorage.encryptString(JSON.stringify(bundle))
      await writeFile(TOKEN_FILE(), encrypted)
    } catch {
      // Non-fatal: in-memory tokens still work for current session
    }
  }

  public async clearTokens(): Promise<void> {
    this.tokens = null
    this.cancelPendingAuth()
    try {
      await unlink(TOKEN_FILE())
    } catch {
      // file may not exist
    }
  }

  public cancelPendingAuth(): void {
    if (this.activeServer) {
      try {
        this.activeServer.close()
      } catch {
        // ignore
      }
      this.activeServer = null
    }
  }

  public async loginWithPkce(clientIdRaw: string): Promise<SpotifyTokenBundle> {
    const clientId = clientIdRaw.trim()
    if (!isValidSpotifyClientId(clientId)) {
      throw new Error('Invalid Spotify Client ID. Expected the 32-character hex ID from your Spotify Developer Dashboard.')
    }

    this.cancelPendingAuth()

    const { verifier, challenge } = generatePkcePair()
    const state = base64UrlEncode(randomBytes(24))

    const code = await new Promise<string>((resolve, reject) => {
      let settled = false
      const finish = (err: Error | null, authCode?: string) => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        this.cancelPendingAuth()
        if (err) reject(err)
        else resolve(authCode!)
      }

      const server = createServer((req, res) => {
        try {
          const url = new URL(req.url || '/', `http://${SPOTIFY_LOOPBACK_HOST}:${SPOTIFY_LOOPBACK_PORT}`)
          if (url.pathname !== '/callback') {
            res.writeHead(404, { 'Content-Type': 'text/plain' })
            res.end('Not found')
            return
          }

          const returnedState = url.searchParams.get('state')
          const returnedError = url.searchParams.get('error')
          const returnedCode = url.searchParams.get('code')

          if (!returnedState || returnedState !== state) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
            res.end(renderCallbackPage('Authentication Failed', 'State verification failed. Please retry connecting Spotify from AURA.', true))
            finish(new Error('OAuth state mismatch.'))
            return
          }

          if (returnedError) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
            res.end(renderCallbackPage('Spotify Connection Cancelled', `Spotify returned: ${returnedError}. You can close this tab.`, true))
            finish(new Error(`Spotify authorization denied: ${returnedError}`))
            return
          }

          if (!returnedCode) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
            res.end(renderCallbackPage('Authentication Failed', 'No authorization code received from Spotify.', true))
            finish(new Error('Missing authorization code from Spotify callback.'))
            return
          }

          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(renderCallbackPage('Spotify Connected', 'You can close this browser tab and return to AURA.'))
          finish(null, returnedCode)
        } catch (e) {
          finish(e instanceof Error ? e : new Error('Callback handling failed.'))
        }
      })

      this.activeServer = server

      const timeout = setTimeout(() => {
        finish(new Error('Spotify login timed out after 3 minutes. Please try again.'))
      }, 3 * 60 * 1000)

      server.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') {
          finish(new Error(`Port ${SPOTIFY_LOOPBACK_PORT} is already in use. Close any other instance of AURA and try again.`))
        } else {
          finish(new Error(`Could not start local OAuth callback server: ${err.message}`))
        }
      })

      server.listen(SPOTIFY_LOOPBACK_PORT, SPOTIFY_LOOPBACK_HOST, () => {
        const params = new URLSearchParams({
          response_type: 'code',
          client_id: clientId,
          scope: SPOTIFY_SCOPES,
          redirect_uri: SPOTIFY_REDIRECT_URI,
          state,
          code_challenge_method: 'S256',
          code_challenge: challenge
        })
        shell.openExternal(`${SPOTIFY_AUTH_URL}?${params.toString()}`).catch((err) => {
          finish(new Error(`Could not open browser for Spotify login: ${err instanceof Error ? err.message : 'unknown error'}`))
        })
      })
    })

    const tokenRes = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: SPOTIFY_REDIRECT_URI,
        client_id: clientId,
        code_verifier: verifier
      })
    })

    if (!tokenRes.ok) {
      const text = await tokenRes.text().catch(() => '')
      throw new Error(`Spotify token exchange failed (${tokenRes.status}). ${text.slice(0, 180)}`.trim())
    }

    const data = (await tokenRes.json()) as {
      access_token: string
      refresh_token?: string
      expires_in: number
      scope?: string
    }

    const bundle: SpotifyTokenBundle = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAtMs: Date.now() + Math.max(60, data.expires_in - 60) * 1000,
      scope: data.scope ?? SPOTIFY_SCOPES,
      clientId
    }
    await this.saveTokens(bundle)
    return bundle
  }

  public async getValidAccessToken(forceRefresh = false): Promise<string | null> {
    if (!this.tokens) return null
    if (!forceRefresh && Date.now() < this.tokens.expiresAtMs) {
      return this.tokens.accessToken
    }
    const refreshed = await this.refresh()
    return refreshed?.accessToken ?? null
  }

  public async refresh(): Promise<SpotifyTokenBundle | null> {
    if (this.refreshInFlight) return this.refreshInFlight
    const current = this.tokens
    if (!current?.refreshToken) {
      await this.clearTokens()
      return null
    }

    this.refreshInFlight = (async () => {
      try {
        const res = await fetch(SPOTIFY_TOKEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: current.refreshToken!,
            client_id: current.clientId
          })
        })
        if (!res.ok) {
          if (res.status === 400 || res.status === 401) {
            await this.clearTokens()
          }
          return null
        }
        const data = (await res.json()) as {
          access_token: string
          refresh_token?: string
          expires_in: number
          scope?: string
        }
        const updated: SpotifyTokenBundle = {
          accessToken: data.access_token,
          refreshToken: data.refresh_token ?? current.refreshToken,
          expiresAtMs: Date.now() + Math.max(60, data.expires_in - 60) * 1000,
          scope: data.scope ?? current.scope,
          clientId: current.clientId
        }
        await this.saveTokens(updated)
        return updated
      } catch {
        return null
      } finally {
        this.refreshInFlight = null
      }
    })()

    return this.refreshInFlight
  }
}
