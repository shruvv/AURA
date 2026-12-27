import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildRecentTrackKey,
  dedupeRecentItems,
  isSameCanonicalTrack
} from '../src/services/lyrics/lyricsMatcher.ts'
import type { RecentItem, Track } from '../src/types/aura.ts'

function makeTrack(overrides: Partial<Track>): Track {
  return {
    id: 'companion:ytmusic|vid1|Bad Habit',
    title: 'Bad Habit',
    artist: 'Steve Lacy',
    album: 'Gemini Rights',
    durationMs: 232000,
    artworkUrl: null,
    source: 'companion',
    ...overrides
  }
}

test('buildRecentTrackKey matches the same song across companion, GSMTC, and Spotify', () => {
  const fromCompanion = makeTrack({
    id: 'companion:ytmusic|vid1|Bad Habit',
    source: 'companion',
    artist: 'Steve Lacy',
    album: 'Gemini Rights'
  })
  const fromGsmtc = makeTrack({
    id: 'gsmtc:chrome.exe|Bad Habit (Official Video)|Steve Lacy - Topic|',
    title: 'Bad Habit (Official Video)',
    artist: 'Steve Lacy - Topic',
    album: '',
    source: 'gsmtc'
  })
  const fromSpotify = makeTrack({
    id: 'spotify:abc123',
    source: 'spotify',
    title: 'Bad Habit',
    artist: 'Steve Lacy',
    album: 'Gemini Rights'
  })

  assert.equal(buildRecentTrackKey(fromCompanion), buildRecentTrackKey(fromGsmtc))
  assert.equal(buildRecentTrackKey(fromCompanion), buildRecentTrackKey(fromSpotify))
  assert.equal(isSameCanonicalTrack(fromCompanion, fromGsmtc), true)
})

test('dedupeRecentItems collapses duplicates, keeps newest playedAt, and merges metadata', () => {
  const items: RecentItem[] = [
    {
      playedAt: 1000,
      track: makeTrack({
        id: 'gsmtc:chrome|oh yeah?|Steve Lacy|',
        title: 'oh yeah?',
        artist: 'Steve Lacy',
        album: '',
        artworkUrl: null,
        durationMs: 0,
        source: 'gsmtc'
      })
    },
    {
      playedAt: 2000,
      track: makeTrack({
        id: 'companion:ytmusic|vid2|oh yeah?',
        title: 'oh yeah?',
        artist: 'Steve Lacy',
        album: 'Oh yeah?',
        artworkUrl: 'https://example.com/art.jpg',
        durationMs: 381000,
        source: 'companion'
      })
    },
    {
      playedAt: 1500,
      track: makeTrack({
        id: 'companion:ytmusic|vid3|Bad Habit',
        title: 'Bad Habit',
        artist: 'Steve Lacy',
        album: 'Gemini Rights',
        source: 'companion'
      })
    },
    {
      playedAt: 1200,
      track: makeTrack({
        id: 'gsmtc:electron|Bad Habit|Steve Lacy|',
        title: 'Bad Habit',
        artist: 'Steve Lacy',
        album: '',
        source: 'gsmtc'
      })
    }
  ]

  const deduped = dedupeRecentItems(items)
  assert.equal(deduped.length, 2)
  assert.equal(deduped[0].track.title, 'oh yeah?')
  assert.equal(deduped[0].playedAt, 2000)
  assert.equal(deduped[0].track.artworkUrl, 'https://example.com/art.jpg')
  assert.equal(deduped[0].track.durationMs, 381000)
  assert.equal(deduped[1].track.title, 'Bad Habit')
  assert.equal(deduped[1].playedAt, 1500)
})

test('dedupeRecentItems merges placeholder artist entry with resolved artist entry', () => {
  const items: RecentItem[] = [
    {
      playedAt: 1000,
      track: makeTrack({
        id: 'companion:ytmusic|Night Drive|YouTube Music',
        title: 'Night Drive',
        artist: 'YouTube Music',
        album: '',
        source: 'companion'
      })
    },
    {
      playedAt: 1200,
      track: makeTrack({
        id: 'gsmtc:chrome|Night Drive|Neon Echo|',
        title: 'Night Drive',
        artist: 'Neon Echo',
        album: '',
        source: 'gsmtc'
      })
    }
  ]

  const deduped = dedupeRecentItems(items)
  assert.equal(deduped.length, 1)
  assert.equal(deduped[0].track.artist, 'Neon Echo')
})

test('local tracks with different file paths do not collide', () => {
  const a = makeTrack({
    id: 'local:c:\\music\\a.mp3',
    title: 'Untitled',
    artist: 'Local Library',
    source: 'local',
    filePath: 'C:\\Music\\a.mp3'
  })
  const b = makeTrack({
    id: 'local:c:\\music\\b.mp3',
    title: 'Untitled',
    artist: 'Local Library',
    source: 'local',
    filePath: 'C:\\Music\\b.mp3'
  })
  assert.notEqual(buildRecentTrackKey(a), buildRecentTrackKey(b))
  assert.equal(dedupeRecentItems([{ track: a, playedAt: 1 }, { track: b, playedAt: 2 }]).length, 2)
})
