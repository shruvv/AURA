import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  SPOTIFY_REDIRECT_URI,
  generatePkcePair,
  isValidSpotifyClientId
} from '../electron/main/spotifyPkce.ts'

test('isValidSpotifyClientId accepts valid 32-char hex IDs and rejects invalid values', () => {
  assert.equal(isValidSpotifyClientId('a1b2c3d4e5f60718293a4b5c6d7e8f90'), true)
  assert.equal(isValidSpotifyClientId('  A1B2C3D4E5F60718293A4B5C6D7E8F90  '), true)
  assert.equal(isValidSpotifyClientId(''), false)
  assert.equal(isValidSpotifyClientId('not-a-valid-client-id'), false)
  assert.equal(isValidSpotifyClientId('a1b2c3d4e5f60718293a4b5c6d7e8f9'), false) // 31 chars
})

test('generatePkcePair generates a valid S256 verifier and challenge pair', () => {
  const { verifier, challenge } = generatePkcePair()
  assert.ok(verifier.length >= 43 && verifier.length <= 128)
  assert.ok(!/[+/=]/.test(verifier))
  assert.ok(!/[+/=]/.test(challenge))

  const expected = createHash('sha256')
    .update(verifier)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
  assert.equal(challenge, expected)
})

test('SPOTIFY_REDIRECT_URI uses explicit IPv4 loopback instead of localhost', () => {
  assert.equal(SPOTIFY_REDIRECT_URI.startsWith('http://127.0.0.1:'), true)
  assert.equal(SPOTIFY_REDIRECT_URI.includes('localhost'), false)
})
