import type { RecentItem, Track } from '../../types/aura.ts'

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s*\((official\s*(music\s*)?video|official\s*audio|lyric\s*video|lyrics|visualizer|audio|hd|4k|explicit|clean|remaster(ed)?(\s*\d{4})?)\)/gi, '')
    .replace(/\s*\[(official\s*(music\s*)?video|official\s*audio|lyric\s*video|lyrics|visualizer|audio|hd|4k|explicit|clean|remaster(ed)?(\s*\d{4})?)\]/gi, '')
    .replace(/\s*-\s*topic$/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const PLACEHOLDER_ARTISTS = new Set([
  'youtube music',
  'youtube',
  'spotify',
  'local library',
  'media app',
  'unknown artist'
])

/**
 * Canonical identity key for deduplicating playback history across sources
 * (e.g. YouTube Music companion vs Windows GSMTC vs Spotify Connect).
 */
export function buildRecentTrackKey(
  track: Pick<Track, 'id' | 'title' | 'artist' | 'source' | 'filePath'>
): string {
  if (track.source === 'local' && track.filePath) {
    return `local:${track.filePath.trim().toLowerCase()}`
  }
  const title = normalizeText(track.title || '')
  const rawArtist = (track.artist || '').split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0] || ''
  const normArtist = normalizeText(rawArtist)
  const artist = PLACEHOLDER_ARTISTS.has(normArtist) ? '' : normArtist
  if (title && artist) {
    return `${artist}::${title}`
  }
  if (title) {
    return `title::${title}`
  }
  return track.id
}

export function isSameCanonicalTrack(
  a: Pick<Track, 'id' | 'title' | 'artist' | 'source' | 'filePath'>,
  b: Pick<Track, 'id' | 'title' | 'artist' | 'source' | 'filePath'>
): boolean {
  if (a.id === b.id) return true
  const keyA = buildRecentTrackKey(a)
  const keyB = buildRecentTrackKey(b)
  if (keyA === keyB) return true
  // Treat a placeholder-artist entry (e.g. title::song) as matching a resolved-artist entry
  // when titles match exactly so late artist metadata never creates a duplicate row.
  const normTitleA = normalizeText(a.title || '')
  const normTitleB = normalizeText(b.title || '')
  if (normTitleA && normTitleA === normTitleB) {
    const aMissingArtist = keyA.startsWith('title::')
    const bMissingArtist = keyB.startsWith('title::')
    if (aMissingArtist || bMissingArtist) return true
  }
  return false
}

/**
 * Deduplicates Recently Played history items by canonical song identity,
 * preserving the newest playedAt timestamp and richest track metadata.
 */
export function dedupeRecentItems(items: RecentItem[], limit = 50): RecentItem[] {
  const sorted = [...items].filter((item) => item && item.track).sort((a, b) => (b.playedAt || 0) - (a.playedAt || 0))
  const result: RecentItem[] = []

  for (const item of sorted) {
    const existingIdx = result.findIndex((entry) => isSameCanonicalTrack(entry.track, item.track))
    if (existingIdx === -1) {
      result.push(item)
    } else {
      const existing = result[existingIdx]
      const existingArtistNorm = normalizeText(existing.track.artist || '')
      const incomingArtistNorm = normalizeText(item.track.artist || '')
      const pickIncomingArtist =
        (!existingArtistNorm || PLACEHOLDER_ARTISTS.has(existingArtistNorm)) &&
        incomingArtistNorm &&
        !PLACEHOLDER_ARTISTS.has(incomingArtistNorm)

      result[existingIdx] = {
        playedAt: Math.max(existing.playedAt || 0, item.playedAt || 0),
        track: {
          ...existing.track,
          artist: pickIncomingArtist ? item.track.artist : existing.track.artist,
          album: existing.track.album || item.track.album,
          artworkUrl: existing.track.artworkUrl || item.track.artworkUrl,
          durationMs: existing.track.durationMs > 0 ? existing.track.durationMs : item.track.durationMs
        }
      }
    }
  }

  return result.slice(0, limit)
}

export function buildTrackLyricsKey(track: Pick<Track, 'title' | 'artist' | 'durationMs'>): string {
  const title = normalizeText(track.title)
  const artist = normalizeText(track.artist.split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0] || track.artist)
  const bucketSec = track.durationMs > 0 ? Math.round(track.durationMs / 5000) * 5 : 0
  return `${artist}::${title}::${bucketSec}`
}

export function scoreTrackMatch(
  queryTitle: string,
  queryArtist: string,
  queryDurationMs: number,
  candidateTitle: string,
  candidateArtist: string,
  candidateDurationSec: number
): number {
  const qt = normalizeText(queryTitle)
  const ct = normalizeText(candidateTitle)
  const qa = normalizeText(queryArtist)
  const ca = normalizeText(candidateArtist)

  if (!qt || !ct) return 0

  let score = 0
  if (qt === ct) score += 0.55
  else if (ct.includes(qt) || qt.includes(ct)) score += 0.42
  else {
    const qTokens = new Set(qt.split(' '))
    const cTokens = new Set(ct.split(' '))
    let hit = 0
    for (const t of qTokens) if (cTokens.has(t)) hit++
    score += (hit / Math.max(qTokens.size, cTokens.size)) * 0.4
  }

  if (qa && ca) {
    if (qa === ca) score += 0.3
    else if (ca.includes(qa) || qa.includes(ca)) score += 0.24
    else {
      const qTokens = new Set(qa.split(' '))
      const cTokens = new Set(ca.split(' '))
      let hit = 0
      for (const t of qTokens) if (cTokens.has(t)) hit++
      score += (hit / Math.max(qTokens.size, cTokens.size)) * 0.22
    }
  } else {
    score += 0.1
  }

  const qSec = queryDurationMs / 1000
  if (qSec > 5 && candidateDurationSec > 5) {
    const diff = Math.abs(candidateDurationSec - qSec)
    if (diff <= 3) score += 0.15
    else if (diff <= 8) score += 0.08
    else if (diff > 25) score -= 0.25
  } else {
    score += 0.05
  }

  return Math.max(0, Math.min(1, score))
}
