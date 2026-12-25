import type { LyricsDocument, LyricsSearchResult, Track } from '../../types/aura'
import { buildLyricsDocument, createEmptyLyricsDoc } from './lrcParser'
import { buildTrackLyricsKey, scoreTrackMatch } from './lyricsMatcher'

export async function fetchLyricsForTrack(
  track: Track,
  options?: { forceRefresh?: boolean }
): Promise<LyricsDocument> {
  const key = buildTrackLyricsKey(track)

  if (!options?.forceRefresh && window.aura?.lyrics) {
    const cached = await window.aura.lyrics.getCache(key)
    if (cached) {
      return cached
    }
  }

  if (!window.aura?.lyrics) {
    return createEmptyLyricsDoc(key, track.title, track.artist, track.durationMs)
  }

  const raw: LyricsSearchResult | null = await window.aura.lyrics.fetchBest({
    title: track.title,
    artist: track.artist,
    album: track.album || undefined,
    durationMs: track.durationMs > 0 ? track.durationMs : undefined,
    forceRefresh: options?.forceRefresh
  })

  if (!raw) {
    const miss = createEmptyLyricsDoc(key, track.title, track.artist, track.durationMs)
    await window.aura.lyrics.setCache(miss)
    return miss
  }

  const confidence = scoreTrackMatch(
    track.title,
    track.artist,
    track.durationMs,
    raw.trackName || '',
    raw.artistName || '',
    raw.duration || 0
  )

  if (confidence < 0.42 && !raw.instrumental) {
    const miss = createEmptyLyricsDoc(key, track.title, track.artist, track.durationMs)
    await window.aura.lyrics.setCache(miss)
    return miss
  }

  const doc = buildLyricsDocument(key, raw, confidence)
  await window.aura.lyrics.setCache(doc)
  return doc
}

export async function applySearchResultToTrack(
  track: Track,
  result: LyricsSearchResult
): Promise<LyricsDocument> {
  const key = buildTrackLyricsKey(track)
  let full = result
  if (result.id && !result.lyricsfile && result.hasWordSync && window.aura?.lyrics) {
    const fetched = await window.aura.lyrics.fetchById(result.id)
    if (fetched) full = fetched
  }
  const doc = buildLyricsDocument(key, full, 1)
  if (window.aura?.lyrics) {
    await window.aura.lyrics.setCache(doc)
  }
  return doc
}
