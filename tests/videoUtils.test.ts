import test from 'node:test'
import assert from 'node:assert/strict'
import { extractYouTubeVideoId, buildYouTubeEmbedUrl } from '../src/services/music/videoUtils.ts'

test('extractYouTubeVideoId parses standard, short, and music.youtube URLs', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ')
  assert.equal(extractYouTubeVideoId('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RDAMVM'), 'dQw4w9WgXcQ')
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=42'), 'dQw4w9WgXcQ')
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ')
  assert.equal(extractYouTubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ')
  assert.equal(extractYouTubeVideoId('https://example.com/not-youtube'), null)
  assert.equal(extractYouTubeVideoId(''), null)
})

test('buildYouTubeEmbedUrl uses youtube-nocookie domain', () => {
  const url = buildYouTubeEmbedUrl('dQw4w9WgXcQ')
  assert.ok(url.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?'))
})
