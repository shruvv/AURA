import { app } from 'electron'
import { join } from 'path'
import { readFile, writeFile, mkdir, rename } from 'fs/promises'
import type { AuraSettings, LastPlayback, PersistedData, Playlist, RecentItem, Track } from '../../src/types/aura'
import { DEFAULT_SETTINGS } from '../../src/types/aura'
import { dedupeRecentItems } from '../../src/services/lyrics/lyricsMatcher'

const DATA_FILE = () => join(app.getPath('userData'), 'aura-data.json')

const DEFAULT_DATA: PersistedData = {
  settings: DEFAULT_SETTINGS,
  playlists: [],
  recent: [],
  localTracks: [],
  offsetsByTrackKey: {},
  lastPlayback: null
}

const LEGACY_DEMO_PLAYLIST_IDS = new Set(['pl-late-night', 'pl-ultrawide'])

function isDemoTrack(track?: Track | null): boolean {
  if (!track) return false
  return Boolean(track.isDemo || track.source === 'demo' || track.id.startsWith('demo-'))
}

let cached: PersistedData | null = null

export async function loadPersistedData(): Promise<PersistedData> {
  if (cached) return cached
  try {
    const raw = await readFile(DATA_FILE(), 'utf-8')
    const parsed = JSON.parse(raw) as Partial<PersistedData>
    const rawSettings = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) }
    if ((rawSettings.lastCompanionService as string) !== 'ytmusic' && (rawSettings.lastCompanionService as string) !== 'youtube') {
      rawSettings.lastCompanionService = 'ytmusic'
    }
    const validStyles = new Set(['word-flow', 'pulse', 'dreamscape', 'drift', 'halo', 'kinetic', 'neon', 'scroll', 'minimal'])
    if (!validStyles.has(rawSettings.lyricStyle as string)) {
      const legacy = rawSettings.lyricStyle as string
      if (legacy === 'floating') rawSettings.lyricStyle = 'dreamscape'
      else if (legacy === 'sing') rawSettings.lyricStyle = 'word-flow'
      else if (legacy === 'poster' || legacy === 'editorial') rawSettings.lyricStyle = 'kinetic'
      else rawSettings.lyricStyle = 'pulse'
    }
    const rawPlaylists = Array.isArray(parsed.playlists) ? parsed.playlists : []
    const cleanedPlaylists = rawPlaylists
      .filter((p) => p && !LEGACY_DEMO_PLAYLIST_IDS.has(p.id))
      .map((p) => ({
        ...p,
        trackIds: Array.isArray(p.trackIds) ? p.trackIds.filter((id) => !id.startsWith('demo-')) : []
      }))
    const cleanedRecent = Array.isArray(parsed.recent)
      ? dedupeRecentItems(parsed.recent.filter((r) => r && !isDemoTrack(r.track)), 60)
      : []
    const cleanedLast =
      parsed.lastPlayback &&
      typeof parsed.lastPlayback === 'object' &&
      parsed.lastPlayback.track &&
      !isDemoTrack(parsed.lastPlayback.track)
        ? parsed.lastPlayback
        : null

    cached = {
      settings: rawSettings,
      playlists: cleanedPlaylists,
      recent: cleanedRecent,
      localTracks: Array.isArray(parsed.localTracks) ? parsed.localTracks : [],
      offsetsByTrackKey:
        parsed.offsetsByTrackKey && typeof parsed.offsetsByTrackKey === 'object'
          ? parsed.offsetsByTrackKey
          : {},
      lastPlayback: cleanedLast
    }
    return cached
  } catch {
    cached = structuredClone(DEFAULT_DATA)
    return cached
  }
}

async function persist(): Promise<void> {
  if (!cached) return
  const file = DATA_FILE()
  const tmp = `${file}.tmp`
  try {
    await mkdir(app.getPath('userData'), { recursive: true })
    await writeFile(tmp, JSON.stringify(cached, null, 2), 'utf-8')
    await rename(tmp, file)
  } catch {
    // Fallback direct write
    await writeFile(file, JSON.stringify(cached, null, 2), 'utf-8').catch(() => {})
  }
}

export async function saveSettings(settings: AuraSettings): Promise<void> {
  const data = await loadPersistedData()
  data.settings = { ...DEFAULT_SETTINGS, ...settings }
  await persist()
}

export async function savePlaylists(playlists: Playlist[]): Promise<void> {
  const data = await loadPersistedData()
  data.playlists = playlists
  await persist()
}

export async function saveRecent(recent: RecentItem[]): Promise<void> {
  const data = await loadPersistedData()
  data.recent = dedupeRecentItems(recent, 60)
  await persist()
}

export async function saveLocalTracks(localTracks: Track[]): Promise<void> {
  const data = await loadPersistedData()
  data.localTracks = localTracks
  await persist()
}

export async function saveOffset(trackKey: string, offsetMs: number): Promise<void> {
  const data = await loadPersistedData()
  data.offsetsByTrackKey[trackKey] = offsetMs
  await persist()
}

export async function saveLastPlayback(last: LastPlayback | null): Promise<void> {
  const data = await loadPersistedData()
  data.lastPlayback = last
  await persist()
}
