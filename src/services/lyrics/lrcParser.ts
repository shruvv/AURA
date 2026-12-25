import yaml from 'js-yaml'
import type { LyricLine, LyricWord, LyricsDocument, LyricsSearchResult } from '../../types/aura.ts'

const LINE_TIME_RE = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g
const WORD_TIME_RE = /<(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?>/g
const OFFSET_RE = /^\[offset:([+-]?\d+)\]/i

function toMs(min: string, sec: string, frac?: string): number {
  const m = parseInt(min, 10) || 0
  const s = parseInt(sec, 10) || 0
  let ms = 0
  if (frac) {
    if (frac.length === 1) ms = parseInt(frac, 10) * 100
    else if (frac.length === 2) ms = parseInt(frac, 10) * 10
    else ms = parseInt(frac.slice(0, 3), 10)
  }
  return m * 60_000 + s * 1000 + ms
}

function finalizeLineEnds(lines: LyricLine[], fallbackDurationMs: number): LyricLine[] {
  const sorted = [...lines].sort((a, b) => a.startMs - b.startMs)
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i]
    const next = sorted[i + 1]
    if (!cur.endMs || cur.endMs <= cur.startMs) {
      if (next && next.startMs > cur.startMs) {
        cur.endMs = Math.min(next.startMs, cur.startMs + 8500)
      } else if (fallbackDurationMs > cur.startMs) {
        cur.endMs = Math.min(fallbackDurationMs, cur.startMs + 7000)
      } else {
        cur.endMs = cur.startMs + 5000
      }
    }
    if (cur.words && cur.words.length > 0) {
      for (let w = 0; w < cur.words.length; w++) {
        const word = cur.words[w]
        const nextWord = cur.words[w + 1]
        if (!word.endMs || word.endMs <= word.startMs) {
          word.endMs = nextWord ? Math.max(word.startMs + 80, nextWord.startMs) : Math.max(word.startMs + 180, cur.endMs)
        }
      }
    }
  }
  return sorted
}

export function parseLrc(rawLrc: string, durationMs = 0): { lines: LyricLine[]; hasWordSync: boolean } {
  const rawLines = rawLrc.split(/\r?\n/)
  let globalOffsetMs = 0
  const parsed: LyricLine[] = []
  let hasWordSync = false

  for (let li = 0; li < rawLines.length; li++) {
    const raw = rawLines[li].trim()
    if (!raw) continue

    const offMatch = raw.match(OFFSET_RE)
    if (offMatch) {
      globalOffsetMs = parseInt(offMatch[1], 10) || 0
      continue
    }

    // Skip metadata tags like [ar:...], [ti:...], [al:...], [by:...]
    if (/^\[(ar|ti|al|au|length|by|re|ve|la):/i.test(raw)) continue

    LINE_TIME_RE.lastIndex = 0
    const timestamps: number[] = []
    let match: RegExpExecArray | null
    while ((match = LINE_TIME_RE.exec(raw)) !== null) {
      timestamps.push(toMs(match[1], match[2], match[3]))
    }
    if (timestamps.length === 0) continue

    const textWithWords = raw.replace(LINE_TIME_RE, '').trim()
    if (!textWithWords) continue

    WORD_TIME_RE.lastIndex = 0
    const wordMatches = [...textWithWords.matchAll(WORD_TIME_RE)]

    if (wordMatches.length > 0) {
      hasWordSync = true
      const words: LyricWord[] = []
      let plainPieces = ''

      for (let w = 0; w < wordMatches.length; w++) {
        const wm = wordMatches[w]
        const startMs = Math.max(0, toMs(wm[1], wm[2], wm[3]) + globalOffsetMs)
        const contentStart = (wm.index ?? 0) + wm[0].length
        const contentEnd = w + 1 < wordMatches.length ? (wordMatches[w + 1].index ?? textWithWords.length) : textWithWords.length
        const segment = textWithWords.slice(contentStart, contentEnd)
        if (!segment.trim() && w === wordMatches.length - 1) continue
        plainPieces += segment
        const nextMs =
          w + 1 < wordMatches.length
            ? Math.max(startMs + 60, toMs(wordMatches[w + 1][1], wordMatches[w + 1][2], wordMatches[w + 1][3]) + globalOffsetMs)
            : startMs + 420
        words.push({
          text: segment,
          startMs,
          endMs: nextMs
        })
      }

      const cleanText = plainPieces.replace(/\s{2,}/g, ' ').trim()
      if (cleanText) {
        const lineStart = Math.max(0, (words[0]?.startMs ?? timestamps[0] + globalOffsetMs))
        const lineEnd = words[words.length - 1]?.endMs ?? 0
        parsed.push({
          id: `l-${li}-${lineStart}`,
          text: cleanText,
          startMs: lineStart,
          endMs: lineEnd,
          words
        })
      }
    } else {
      for (const t of timestamps) {
        const startMs = Math.max(0, t + globalOffsetMs)
        parsed.push({
          id: `l-${li}-${startMs}`,
          text: textWithWords,
          startMs,
          endMs: 0
        })
      }
    }
  }

  return {
    lines: finalizeLineEnds(parsed, durationMs),
    hasWordSync
  }
}

interface RawLyricsfileWord {
  text?: unknown
  start_ms?: unknown
  end_ms?: unknown
}

interface RawLyricsfileLine {
  text?: unknown
  start_ms?: unknown
  end_ms?: unknown
  words?: RawLyricsfileWord[]
}

interface RawLyricsfile {
  metadata?: {
    instrumental?: boolean
    duration_ms?: number
  }
  lines?: RawLyricsfileLine[]
  plain?: string
}

export function parseLyricsfile(rawYaml: string, durationMs = 0): {
  lines: LyricLine[]
  hasWordSync: boolean
  instrumental: boolean
  plainText: string | null
} {
  try {
    const doc = yaml.load(rawYaml) as RawLyricsfile | null
    if (!doc || typeof doc !== 'object') {
      return { lines: [], hasWordSync: false, instrumental: false, plainText: null }
    }
    const instrumental = Boolean(doc.metadata?.instrumental)
    const docDuration = typeof doc.metadata?.duration_ms === 'number' ? doc.metadata.duration_ms : durationMs
    const rawLines = Array.isArray(doc.lines) ? doc.lines : []
    let hasWordSync = false
    const lines: LyricLine[] = []

    for (let i = 0; i < rawLines.length; i++) {
      const rl = rawLines[i]
      if (!rl || typeof rl !== 'object') continue
      const startMs = typeof rl.start_ms === 'number' ? Math.max(0, rl.start_ms) : 0
      const endMs = typeof rl.end_ms === 'number' ? Math.max(0, rl.end_ms) : 0
      let text = typeof rl.text === 'string' ? rl.text : ''

      let words: LyricWord[] | undefined
      if (Array.isArray(rl.words) && rl.words.length > 0) {
        const parsedWords: LyricWord[] = []
        for (const rw of rl.words) {
          if (!rw || typeof rw.text !== 'string') continue
          const ws = typeof rw.start_ms === 'number' ? Math.max(0, rw.start_ms) : startMs
          const we = typeof rw.end_ms === 'number' ? Math.max(ws + 40, rw.end_ms) : 0
          parsedWords.push({ text: rw.text, startMs: ws, endMs: we })
        }
        if (parsedWords.length > 0) {
          words = parsedWords
          hasWordSync = true
          if (!text.trim()) {
            text = parsedWords.map((w) => w.text).join('').trim()
          }
        }
      }

      if (!text.trim()) continue
      lines.push({
        id: `yf-${i}-${startMs}`,
        text: text.trim(),
        startMs,
        endMs,
        words
      })
    }

    const plainText = typeof doc.plain === 'string' ? doc.plain.trim() || null : null
    return {
      lines: finalizeLineEnds(lines, docDuration),
      hasWordSync,
      instrumental,
      plainText
    }
  } catch {
    return { lines: [], hasWordSync: false, instrumental: false, plainText: null }
  }
}

export function buildLyricsDocument(
  key: string,
  result: LyricsSearchResult,
  confidence = 1
): LyricsDocument {
  const durationMs = Math.round((result.duration || 0) * 1000)

  if (result.instrumental) {
    return {
      key,
      trackTitle: result.trackName,
      artistName: result.artistName,
      albumName: result.albumName || '',
      durationMs,
      source: 'lrclib-lrc',
      synced: false,
      hasWordSync: false,
      instrumental: true,
      lines: [],
      plainText: null,
      confidence,
      fetchedAt: Date.now()
    }
  }

  // Prefer LRCLIB YAML lyricsfile when word-level timing exists
  if (result.lyricsfile && result.lyricsfile.trim()) {
    const yf = parseLyricsfile(result.lyricsfile, durationMs)
    if (yf.instrumental) {
      return {
        key,
        trackTitle: result.trackName,
        artistName: result.artistName,
        albumName: result.albumName || '',
        durationMs,
        source: 'lrclib-word',
        synced: false,
        hasWordSync: false,
        instrumental: true,
        lines: [],
        plainText: null,
        confidence,
        fetchedAt: Date.now()
      }
    }
    if (yf.lines.length > 0 && yf.hasWordSync) {
      return {
        key,
        trackTitle: result.trackName,
        artistName: result.artistName,
        albumName: result.albumName || '',
        durationMs,
        source: 'lrclib-word',
        synced: true,
        hasWordSync: true,
        instrumental: false,
        lines: yf.lines,
        plainText: yf.plainText ?? yf.lines.map((l) => l.text).join('\n'),
        confidence,
        fetchedAt: Date.now()
      }
    }
  }

  // Standard or enhanced word-level LRC
  if (result.syncedLyrics && result.syncedLyrics.trim()) {
    const lrc = parseLrc(result.syncedLyrics, durationMs)
    if (lrc.lines.length > 0) {
      return {
        key,
        trackTitle: result.trackName,
        artistName: result.artistName,
        albumName: result.albumName || '',
        durationMs,
        source: lrc.hasWordSync ? 'lrclib-word' : 'lrclib-lrc',
        synced: true,
        hasWordSync: lrc.hasWordSync,
        instrumental: false,
        lines: lrc.lines,
        plainText: result.plainLyrics?.trim() || lrc.lines.map((l) => l.text).join('\n'),
        confidence,
        fetchedAt: Date.now()
      }
    }
  }

  // Fallback to plain lyrics
  if (result.plainLyrics && result.plainLyrics.trim()) {
    const lines = result.plainLyrics
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, i) => ({
        id: `p-${i}`,
        text,
        startMs: 0,
        endMs: 0
      }))
    return {
      key,
      trackTitle: result.trackName,
      artistName: result.artistName,
      albumName: result.albumName || '',
      durationMs,
      source: 'lrclib-plain',
      synced: false,
      hasWordSync: false,
      instrumental: false,
      lines,
      plainText: result.plainLyrics.trim(),
      confidence,
      fetchedAt: Date.now()
    }
  }

  return {
    key,
    trackTitle: result.trackName,
    artistName: result.artistName,
    albumName: result.albumName || '',
    durationMs,
    source: 'none',
    synced: false,
    hasWordSync: false,
    instrumental: false,
    lines: [],
    plainText: null,
    confidence: 0,
    fetchedAt: Date.now()
  }
}

export function createEmptyLyricsDoc(key: string, title: string, artist: string, durationMs: number): LyricsDocument {
  return {
    key,
    trackTitle: title,
    artistName: artist,
    albumName: '',
    durationMs,
    source: 'none',
    synced: false,
    hasWordSync: false,
    instrumental: false,
    lines: [],
    plainText: null,
    confidence: 0,
    fetchedAt: Date.now()
  }
}
