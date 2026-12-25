import { app } from 'electron'
import { join } from 'path'
import { readFile, writeFile, mkdir } from 'fs/promises'
import type { LyricsDocument, LyricsSearchResult } from '../../src/types/aura'

const LRCLIB_BASE = 'https://lrclib.net/api'
const USER_AGENT = 'AURA-Desktop/1.0.0 (Windows Ambient Music & Lyrics)'
const CACHE_FILE = () => join(app.getPath('userData'), 'lyrics-cache.json')
const MAX_CACHE_ENTRIES = 250

let memoryCache: Record<string, LyricsDocument> | null = null

async function ensureCacheLoaded(): Promise<Record<string, LyricsDocument>> {
  if (memoryCache) return memoryCache
  try {
    const raw = await readFile(CACHE_FILE(), 'utf-8')
    const parsed = JSON.parse(raw)
    memoryCache = parsed && typeof parsed === 'object' ? (parsed as Record<string, LyricsDocument>) : {}
  } catch {
    memoryCache = {}
  }
  return memoryCache
}

async function flushCache(): Promise<void> {
  if (!memoryCache) return
  try {
    await mkdir(app.getPath('userData'), { recursive: true })
    await writeFile(CACHE_FILE(), JSON.stringify(memoryCache), 'utf-8')
  } catch {
    // Non-fatal cache write failure
  }
}

export async function getCachedLyrics(key: string): Promise<LyricsDocument | null> {
  const cache = await ensureCacheLoaded()
  const hit = cache[key]
  if (!hit) return null
  // Expire negative ("none") entries after 6 hours so retries work later
  if (hit.source === 'none' && Date.now() - hit.fetchedAt > 6 * 3600 * 1000) {
    delete cache[key]
    return null
  }
  return hit
}

export async function setCachedLyrics(doc: LyricsDocument): Promise<void> {
  const cache = await ensureCacheLoaded()
  cache[doc.key] = doc
  const keys = Object.keys(cache)
  if (keys.length > MAX_CACHE_ENTRIES) {
    keys.sort((a, b) => (cache[a]?.fetchedAt ?? 0) - (cache[b]?.fetchedAt ?? 0))
    const toRemove = keys.length - MAX_CACHE_ENTRIES
    for (let i = 0; i < toRemove; i++) {
      delete cache[keys[i]]
    }
  }
  await flushCache()
}

export async function clearLyricsCache(): Promise<number> {
  const cache = await ensureCacheLoaded()
  const count = Object.keys(cache).length
  memoryCache = {}
  await flushCache()
  return count
}

async function fetchJson<T>(url: string, timeoutMs = 9000): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json'
      },
      signal: controller.signal
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function cleanTrackString(raw: string): string {
  return raw
    .replace(/\s*\((official\s*(music\s*)?video|official\s*audio|lyric\s*video|lyrics|visualizer|audio|hd|4k|remaster(ed)?(\s*\d{4})?)\)/gi, '')
    .replace(/\s*\[(official\s*(music\s*)?video|official\s*audio|lyric\s*video|lyrics|visualizer|audio|hd|4k|remaster(ed)?(\s*\d{4})?)\]/gi, '')
    .replace(/\s*-\s*topic$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export async function lrclibFetchBest(query: {
  title: string
  artist: string
  album?: string
  durationMs?: number
}): Promise<LyricsSearchResult | null> {
  const cleanTitle = cleanTrackString(query.title)
  const cleanArtist = cleanTrackString(query.artist)
    .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0]
    ?.trim() || cleanTrackString(query.artist)

  if (!cleanTitle) return null

  // 1. Exact endpoint when artist & duration exist
  if (cleanArtist && query.durationMs && query.durationMs > 5000) {
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
      duration: String(Math.round(query.durationMs / 1000))
    })
    if (query.album) params.set('album_name', cleanTrackString(query.album))
    const exact = await fetchJson<LyricsSearchResult>(`${LRCLIB_BASE}/get?${params.toString()}`)
    if (exact && exact.id) return exact
  }

  // 2. Search endpoint with track + artist
  const searchParams = new URLSearchParams({
    track_name: cleanTitle
  })
  if (cleanArtist) searchParams.set('artist_name', cleanArtist)
  let results = await fetchJson<LyricsSearchResult[]>(`${LRCLIB_BASE}/search?${searchParams.toString()}`)

  // 3. Broader q search fallback
  if (!results || results.length === 0) {
    const broad = new URLSearchParams({ q: `${cleanTitle} ${cleanArtist}`.trim() })
    results = await fetchJson<LyricsSearchResult[]>(`${LRCLIB_BASE}/search?${broad.toString()}`)
  }

  if (!results || results.length === 0) return null

  // Pick best candidate (prefer word-sync > synced > duration closeness)
  const targetSec = query.durationMs ? query.durationMs / 1000 : 0
  const ranked = [...results].sort((a, b) => scoreCandidate(b, cleanTitle, cleanArtist, targetSec) - scoreCandidate(a, cleanTitle, cleanArtist, targetSec))
  const winner = ranked[0]
  if (!winner) return null

  // Verify minimum confidence so we never match the wrong song
  if (scoreCandidate(winner, cleanTitle, cleanArtist, targetSec) < 35) {
    return null
  }

  // Ensure full payload (including lyricsfile) when available
  if (winner.id && !winner.lyricsfile && winner.hasWordSync) {
    const full = await fetchJson<LyricsSearchResult>(`${LRCLIB_BASE}/get/${winner.id}`)
    if (full && full.id) return full
  }
  return winner
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenOverlap(a: string, b: string): number {
  const ta = new Set(normalize(a).split(' ').filter(Boolean))
  const tb = new Set(normalize(b).split(' ').filter(Boolean))
  if (ta.size === 0 || tb.size === 0) return 0
  let hits = 0
  for (const t of ta) if (tb.has(t)) hits++
  return hits / Math.max(ta.size, tb.size)
}

function scoreCandidate(c: LyricsSearchResult, title: string, artist: string, targetSec: number): number {
  let score = 0
  const nTitle = normalize(title)
  const cTitle = normalize(c.trackName || '')
  if (nTitle && cTitle === nTitle) score += 50
  else score += tokenOverlap(title, c.trackName || '') * 42

  if (artist) {
    const nArtist = normalize(artist)
    const cArtist = normalize(c.artistName || '')
    if (cArtist === nArtist) score += 30
    else if (cArtist.includes(nArtist) || nArtist.includes(cArtist)) score += 22
    else score += tokenOverlap(artist, c.artistName || '') * 20
  } else {
    score += 10
  }

  if (targetSec > 5 && c.duration > 5) {
    const diff = Math.abs(c.duration - targetSec)
    if (diff <= 2) score += 20
    else if (diff <= 5) score += 14
    else if (diff <= 12) score += 6
    else if (diff > 30) score -= 25
    else score -= 10
  }

  if (c.hasWordSync || (c.lyricsfile && c.lyricsfile.includes('words:'))) score += 12
  else if (c.syncedLyrics) score += 8
  else if (c.plainLyrics) score += 2

  return score
}

export async function lrclibFetchById(id: number): Promise<LyricsSearchResult | null> {
  if (!Number.isFinite(id) || id <= 0) return null
  return fetchJson<LyricsSearchResult>(`${LRCLIB_BASE}/get/${Math.floor(id)}`)
}

export async function lrclibSearch(query: string): Promise<LyricsSearchResult[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const params = new URLSearchParams({ q: trimmed })
  const res = await fetchJson<LyricsSearchResult[]>(`${LRCLIB_BASE}/search?${params.toString()}`)
  return Array.isArray(res) ? res.slice(0, 25) : []
}
