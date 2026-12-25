import { dialog, type BrowserWindow } from 'electron'
import { readdir, stat, open } from 'fs/promises'
import { basename, extname, join, resolve } from 'path'
import type { Track } from '../../src/types/aura'

const SUPPORTED_EXTS = new Set(['.mp3', '.flac', '.wav', '.ogg', '.m4a', '.aac', '.opus', '.webm'])
const allowedPaths = new Set<string>()

function normalizeKey(filePath: string): string {
  return resolve(filePath).toLowerCase()
}

export function authorizeLocalPath(filePath: string): void {
  allowedPaths.add(normalizeKey(filePath))
}

export function authorizeLocalPaths(paths: string[]): void {
  for (const p of paths) {
    if (p) authorizeLocalPath(p)
  }
}

export function isAuthorizedLocalPath(filePath: string): boolean {
  return allowedPaths.has(normalizeKey(filePath))
}

export function toAuraMediaUrl(filePath: string): string {
  authorizeLocalPath(filePath)
  return `aura-media://local?path=${encodeURIComponent(resolve(filePath))}`
}

function parseFilenameFallback(filePath: string): { title: string; artist: string } {
  const stem = basename(filePath, extname(filePath))
    .replace(/^\d{1,3}[\s._-]+/, '')
    .replace(/_/g, ' ')
    .trim()
  const parts = stem.split(/\s+-\s+/)
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim()
    }
  }
  return { title: stem || basename(filePath), artist: 'Local Library' }
}

function decodeId3Text(buf: Buffer): string {
  if (buf.length === 0) return ''
  const encoding = buf[0]
  const data = buf.subarray(1)
  let text = ''
  if (encoding === 0) {
    text = data.toString('latin1')
  } else if (encoding === 1 || encoding === 2) {
    // UTF-16 with BOM (1) or UTF-16BE (2)
    if (encoding === 1 && data.length >= 2 && data[0] === 0xff && data[1] === 0xfe) {
      text = data.subarray(2).toString('utf16le')
    } else if (data.length >= 2) {
      // swap BE -> LE
      const offset = encoding === 1 && data[0] === 0xfe && data[1] === 0xff ? 2 : 0
      const swapped = Buffer.alloc(data.length - offset)
      for (let i = 0; i + 1 < swapped.length; i += 2) {
        swapped[i] = data[offset + i + 1]
        swapped[i + 1] = data[offset + i]
      }
      text = swapped.toString('utf16le')
    }
  } else {
    text = data.toString('utf8')
  }
  return text.replace(/\0+$/g, '').trim()
}

function parseApic(buf: Buffer): string | null {
  if (buf.length < 16) return null
  const encoding = buf[0]
  let idx = 1
  const mimeEnd = buf.indexOf(0, idx)
  if (mimeEnd === -1) return null
  const mime = buf.subarray(idx, mimeEnd).toString('latin1') || 'image/jpeg'
  idx = mimeEnd + 2 // skip null + picture type byte
  if (idx >= buf.length) return null

  if (encoding === 1 || encoding === 2) {
    while (idx + 1 < buf.length && !(buf[idx] === 0 && buf[idx + 1] === 0)) {
      idx += 2
    }
    idx += 2
  } else {
    const descEnd = buf.indexOf(0, idx)
    if (descEnd === -1) return null
    idx = descEnd + 1
  }

  if (idx >= buf.length) return null
  const img = buf.subarray(idx)
  if (img.length < 64 || img.length > 3 * 1024 * 1024) return null
  const safeMime = mime.startsWith('image/') ? mime : 'image/jpeg'
  return `data:${safeMime};base64,${img.toString('base64')}`
}

async function readId3v2(filePath: string): Promise<{
  title?: string
  artist?: string
  album?: string
  artworkUrl?: string | null
}> {
  const fh = await open(filePath, 'r')
  try {
    const header = Buffer.alloc(10)
    const { bytesRead } = await fh.read(header, 0, 10, 0)
    if (bytesRead < 10 || header.subarray(0, 3).toString('ascii') !== 'ID3') return {}

    const version = header[3]
    const tagSize =
      ((header[6] & 0x7f) << 21) |
      ((header[7] & 0x7f) << 14) |
      ((header[8] & 0x7f) << 7) |
      (header[9] & 0x7f)

    const readLen = Math.min(tagSize, 2 * 1024 * 1024)
    const body = Buffer.alloc(readLen)
    await fh.read(body, 0, readLen, 10)

    const out: { title?: string; artist?: string; album?: string; artworkUrl?: string | null } = {}
    let pos = 0

    while (pos + 10 < body.length) {
      const id = body.subarray(pos, pos + 4).toString('ascii')
      if (!/^[A-Z0-9]{4}$/.test(id)) break
      const frameSize =
        version === 4
          ? ((body[pos + 4] & 0x7f) << 21) |
            ((body[pos + 5] & 0x7f) << 14) |
            ((body[pos + 6] & 0x7f) << 7) |
            (body[pos + 7] & 0x7f)
          : body.readUInt32BE(pos + 4)

      if (frameSize <= 0 || pos + 10 + frameSize > body.length) break
      const data = body.subarray(pos + 10, pos + 10 + frameSize)

      if (id === 'TIT2') out.title = decodeId3Text(data)
      else if (id === 'TPE1') out.artist = decodeId3Text(data)
      else if (id === 'TALB') out.album = decodeId3Text(data)
      else if (id === 'APIC' && !out.artworkUrl) out.artworkUrl = parseApic(data)

      pos += 10 + frameSize
    }
    return out
  } catch {
    return {}
  } finally {
    await fh.close()
  }
}

export async function inspectAudioFile(filePath: string): Promise<Track | null> {
  try {
    const absPath = resolve(filePath)
    const ext = extname(absPath).toLowerCase()
    if (!SUPPORTED_EXTS.has(ext)) return null
    const info = await stat(absPath)
    if (!info.isFile()) return null

    authorizeLocalPath(absPath)
    const fallback = parseFilenameFallback(absPath)
    const tags = ext === '.mp3' ? await readId3v2(absPath) : {}

    return {
      id: `local:${normalizeKey(absPath)}`,
      title: tags.title || fallback.title,
      artist: tags.artist || fallback.artist,
      album: tags.album || '',
      durationMs: 0,
      artworkUrl: tags.artworkUrl ?? null,
      source: 'local',
      filePath: absPath,
      addedAt: Date.now()
    }
  } catch {
    return null
  }
}

async function collectAudioFiles(dir: string, depth = 0, acc: string[] = []): Promise<string[]> {
  if (depth > 3 || acc.length >= 400) return acc
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (acc.length >= 400) break
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        await collectAudioFiles(full, depth + 1, acc)
      } else if (entry.isFile() && SUPPORTED_EXTS.has(extname(entry.name).toLowerCase())) {
        acc.push(full)
      }
    }
  } catch {
    // skip unreadable directory
  }
  return acc
}

export async function pickLocalFiles(win: BrowserWindow | null): Promise<Track[]> {
  const res = await dialog.showOpenDialog(win ?? undefined!, {
    title: 'Add Audio Files to AURA',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Audio Files',
        extensions: ['mp3', 'flac', 'wav', 'ogg', 'm4a', 'aac', 'opus', 'webm']
      }
    ]
  })
  if (res.canceled || res.filePaths.length === 0) return []
  const tracks: Track[] = []
  for (const fp of res.filePaths) {
    const t = await inspectAudioFile(fp)
    if (t) tracks.push(t)
  }
  return tracks
}

export async function pickLocalFolder(
  win: BrowserWindow | null
): Promise<{ folder: string; tracks: Track[] } | null> {
  const res = await dialog.showOpenDialog(win ?? undefined!, {
    title: 'Select Music Folder for AURA',
    properties: ['openDirectory']
  })
  if (res.canceled || res.filePaths.length === 0) return null
  const folder = res.filePaths[0]
  const files = await collectAudioFiles(folder)
  const tracks: Track[] = []
  for (const fp of files) {
    const t = await inspectAudioFile(fp)
    if (t) tracks.push(t)
  }
  return { folder, tracks }
}

export async function scanLocalFolders(folders: string[]): Promise<Track[]> {
  const seen = new Set<string>()
  const tracks: Track[] = []
  for (const folder of folders) {
    const files = await collectAudioFiles(folder)
    for (const fp of files) {
      const k = normalizeKey(fp)
      if (seen.has(k)) continue
      seen.add(k)
      const t = await inspectAudioFile(fp)
      if (t) tracks.push(t)
    }
  }
  return tracks
}
