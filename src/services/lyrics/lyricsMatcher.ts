import type { Track } from '../../types/aura.ts'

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
