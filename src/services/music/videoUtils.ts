const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/

/**
 * Extracts a valid 11-char YouTube video ID from youtube.com, youtu.be, or music.youtube.com URLs.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (YT_ID_RE.test(trimmed)) return trimmed

  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`)
    const host = u.hostname.toLowerCase()
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0] ?? ''
      return YT_ID_RE.test(seg) ? seg : null
    }
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com')
    ) {
      const v = u.searchParams.get('v') ?? ''
      if (YT_ID_RE.test(v)) return v
      const parts = u.pathname.split('/').filter(Boolean)
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1] && YT_ID_RE.test(parts[1])) {
        return parts[1]
      }
    }
  } catch {
    return null
  }
  return null
}

/**
 * Builds a privacy-enhanced, legitimate YouTube embed URL for a validated video ID.
 */
export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&modestbranding=1`
}
