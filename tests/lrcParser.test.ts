import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLrc, parseLyricsfile, buildLyricsDocument } from '../src/services/lyrics/lrcParser.ts'
import { scoreTrackMatch, buildTrackLyricsKey, normalizeText } from '../src/services/lyrics/lyricsMatcher.ts'
import { computeSyncSnapshot, findActiveLineIndex, formatTime } from '../src/engines/synchronisation/syncEngine.ts'

test('parseLrc parses standard line-synced LRC with offset', () => {
  const raw = `[ti:Velvet Horizon]
[offset:200]
[00:05.00]First line here
[00:10.50]Second line here
[00:16.000]Third line here`

  const res = parseLrc(raw, 30_000)
  assert.equal(res.hasWordSync, false)
  assert.equal(res.lines.length, 3)
  assert.equal(res.lines[0].startMs, 5200)
  assert.equal(res.lines[1].startMs, 10700)
  assert.equal(res.lines[0].endMs, 10700)
  assert.equal(res.lines[2].text, 'Third line here')
})

test('parseLrc parses enhanced word-level LRC timestamps', () => {
  const raw = `[00:02.00]<00:02.00>Soft <00:02.50>lights <00:03.20>glow`
  const res = parseLrc(raw, 10_000)
  assert.equal(res.hasWordSync, true)
  assert.equal(res.lines.length, 1)
  assert.equal(res.lines[0].words?.length, 3)
  assert.equal(res.lines[0].words?.[1].text.trim(), 'lights')
  assert.equal(res.lines[0].words?.[1].startMs, 2500)
})

test('parseLyricsfile parses LRCLIB YAML word-level timing', () => {
  const yaml = `
version: "1.0"
metadata:
  title: "Test Track"
  duration_ms: 20000
  instrumental: false
lines:
  - text: "Violet dust drifting"
    start_ms: 1000
    end_ms: 4000
    words:
      - text: "Violet "
        start_ms: 1000
        end_ms: 1800
      - text: "dust "
        start_ms: 1800
        end_ms: 2600
      - text: "drifting"
        start_ms: 2600
        end_ms: 4000
`
  const res = parseLyricsfile(yaml)
  assert.equal(res.hasWordSync, true)
  assert.equal(res.instrumental, false)
  assert.equal(res.lines.length, 1)
  assert.equal(res.lines[0].words?.length, 3)
  assert.equal(res.lines[0].words?.[2].endMs, 4000)
})

test('buildLyricsDocument prefers lyricsfile word-sync over line LRC', () => {
  const doc = buildLyricsDocument('artist::song::180', {
    id: 42,
    trackName: 'Song',
    artistName: 'Artist',
    albumName: 'Album',
    duration: 180,
    instrumental: false,
    hasWordSync: true,
    syncedLyrics: '[00:01.00]Hello world',
    plainLyrics: 'Hello world',
    lyricsfile: `
version: "1.0"
lines:
  - text: "Hello world"
    start_ms: 1000
    end_ms: 3000
    words:
      - text: "Hello "
        start_ms: 1000
        end_ms: 1900
      - text: "world"
        start_ms: 1900
        end_ms: 3000
`
  })
  assert.equal(doc.source, 'lrclib-word')
  assert.equal(doc.hasWordSync, true)
  assert.equal(doc.lines[0].words?.length, 2)
})

test('lyricsMatcher cleans noise tags and penalises large duration mismatches', () => {
  assert.equal(normalizeText('Track Name (Official Music Video)'), 'track name')
  const good = scoreTrackMatch('Midnight City', 'M83', 243_000, 'Midnight City', 'M83', 243)
  const wrongDur = scoreTrackMatch('Midnight City', 'M83', 243_000, 'Midnight City', 'M83', 120)
  const wrongTrack = scoreTrackMatch('Midnight City', 'M83', 243_000, 'Completely Different', 'Other', 240)
  assert.ok(good > 0.9)
  assert.ok(wrongDur < good)
  assert.ok(wrongTrack < 0.3)
  assert.equal(buildTrackLyricsKey({ title: 'Test (Audio)', artist: 'A feat. B', durationMs: 181_000 }), 'a::test::180')
})

test('syncEngine finds active line/word accurately and applies offset', () => {
  const { lines } = parseLrc('[00:01.00]<00:01.00>One <00:02.00>two <00:03.00>three\n[00:06.00]Next line', 12_000)
  assert.equal(findActiveLineIndex(lines, 200), -1)
  assert.equal(findActiveLineIndex(lines, 2100), 0)
  assert.equal(findActiveLineIndex(lines, 6500), 1)

  const snap = computeSyncSnapshot(lines, 2300, 0, true)
  assert.equal(snap.lineIndex, 0)
  assert.equal(snap.wordIndex, 1)
  assert.equal(snap.activeWord?.text.trim(), 'two')

  const shifted = computeSyncSnapshot(lines, 5500, 700, true)
  assert.equal(shifted.lineIndex, 1)
  assert.equal(formatTime(125_400), '2:05')
})
