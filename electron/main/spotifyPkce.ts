import { createHash, randomBytes } from 'crypto'

export const SPOTIFY_LOOPBACK_HOST = '127.0.0.1'
export const SPOTIFY_LOOPBACK_PORT = 43821
export const SPOTIFY_REDIRECT_URI = `http://${SPOTIFY_LOOPBACK_HOST}:${SPOTIFY_LOOPBACK_PORT}/callback`

const CLIENT_ID_RE = /^[a-fA-F0-9]{32}$/

export function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function isValidSpotifyClientId(clientId: string): boolean {
  return CLIENT_ID_RE.test(clientId.trim())
}

export function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = base64UrlEncode(randomBytes(64))
  const challenge = base64UrlEncode(createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}
