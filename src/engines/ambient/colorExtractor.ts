import type { AmbientPalette } from '../../types/aura'
import { DEFAULT_PALETTE } from '../../types/aura'

type RGB = [number, number, number]

function clamp(v: number, min = 0, max = 255): number {
  return Math.max(min, Math.min(max, v))
}

function rgbToHex([r, g, b]: RGB): string {
  return `#${clamp(Math.round(r)).toString(16).padStart(2, '0')}${clamp(Math.round(g))
    .toString(16)
    .padStart(2, '0')}${clamp(Math.round(b)).toString(16).padStart(2, '0')}`
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  return [h / 6, s, l]
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hh = ((h % 1) + 1) % 1
  if (s === 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const hue2rgb = (t: number) => {
    let tt = t
    if (tt < 0) tt += 1
    if (tt > 1) tt -= 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }
  return [
    Math.round(hue2rgb(hh + 1 / 3) * 255),
    Math.round(hue2rgb(hh) * 255),
    Math.round(hue2rgb(hh - 1 / 3) * 255)
  ]
}

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b)
  return Math.min(d, 1 - d)
}

function buildPaletteFromSeeds(primaryRgb: RGB, secondaryRgb?: RGB, tertiaryRgb?: RGB): AmbientPalette {
  const [ph, ps, pl] = rgbToHsl(primaryRgb)
  const domSat = Math.max(0.28, Math.min(0.68, ps * 1.15))
  const domLight = Math.max(0.32, Math.min(0.52, pl))
  const dominant = hslToRgb(ph, domSat, domLight)

  const secRgb: RGB = secondaryRgb
    ? (() => {
        const [sh, ss, sl] = rgbToHsl(secondaryRgb)
        return hslToRgb(sh, Math.max(0.25, Math.min(0.62, ss * 1.1)), Math.max(0.26, Math.min(0.46, sl)))
      })()
    : hslToRgb(ph + 0.14, domSat * 0.9, Math.max(0.25, domLight - 0.06))

  const tertRgb: RGB = tertiaryRgb
    ? (() => {
        const [th, ts, tl] = rgbToHsl(tertiaryRgb)
        return hslToRgb(th, Math.max(0.24, Math.min(0.58, ts)), Math.max(0.28, Math.min(0.48, tl)))
      })()
    : hslToRgb(ph - 0.13, domSat * 0.85, Math.max(0.28, domLight + 0.02))

  const accent = hslToRgb(ph, Math.max(0.42, Math.min(0.76, domSat + 0.12)), 0.72)
  const highlight = hslToRgb(ph, Math.max(0.28, Math.min(0.62, domSat * 0.75)), 0.91)
  const deep = hslToRgb(ph, Math.min(0.38, domSat * 0.55), 0.055)
  const surface = hslToRgb(ph, Math.min(0.3, domSat * 0.45), 0.09)

  return {
    dominant: rgbToHex(dominant),
    secondary: rgbToHex(secRgb),
    tertiary: rgbToHex(tertRgb),
    accent: rgbToHex(accent),
    highlight: rgbToHex(highlight),
    deep: rgbToHex(deep),
    surface: rgbToHex(surface),
    rgb: {
      dominant,
      secondary: secRgb,
      tertiary: tertRgb,
      accent,
      highlight,
      deep
    }
  }
}

const paletteCache = new Map<string, AmbientPalette>()

export async function extractPaletteFromArtwork(artworkUrl: string | null): Promise<AmbientPalette> {
  if (!artworkUrl) return DEFAULT_PALETTE
  const cached = paletteCache.get(artworkUrl)
  if (cached) return cached

  return new Promise((resolve) => {
    const img = new Image()
    if (!artworkUrl.startsWith('data:') && !artworkUrl.startsWith('blob:')) {
      img.crossOrigin = 'anonymous'
    }

    const done = (p: AmbientPalette) => {
      if (paletteCache.size > 40) {
        const first = paletteCache.keys().next().value
        if (first) paletteCache.delete(first)
      }
      paletteCache.set(artworkUrl, p)
      resolve(p)
    }

    const timer = setTimeout(() => resolve(DEFAULT_PALETTE), 3500)

    img.onload = () => {
      clearTimeout(timer)
      try {
        const size = 48
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return done(DEFAULT_PALETTE)
        ctx.drawImage(img, 0, 0, size, size)
        const { data } = ctx.getImageData(0, 0, size, size)

        // Quantize into 24 hue buckets weighted by saturation & mid-luminance
        const buckets: Array<{ r: number; g: number; b: number; w: number; h: number }> = Array.from(
          { length: 24 },
          (_, i) => ({ r: 0, g: 0, b: 0, w: 0, h: i / 24 })
        )
        let avgR = 0
        let avgG = 0
        let avgB = 0
        let avgCount = 0

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const a = data[i + 3]
          if (a < 180) continue
          avgR += r
          avgG += g
          avgB += b
          avgCount++

          const [h, s, l] = rgbToHsl([r, g, b])
          if (l < 0.08 || l > 0.92 || s < 0.14) continue
          const bi = Math.min(23, Math.floor(h * 24))
          const lumWeight = 1 - Math.abs(l - 0.48) * 1.4
          const weight = (s * 1.4 + 0.2) * Math.max(0.15, lumWeight)
          buckets[bi].r += r * weight
          buckets[bi].g += g * weight
          buckets[bi].b += b * weight
          buckets[bi].w += weight
        }

        const active = buckets
          .filter((b) => b.w > 0.8)
          .sort((a, b) => b.w - a.w)

        if (active.length === 0) {
          if (avgCount === 0) return done(DEFAULT_PALETTE)
          return done(
            buildPaletteFromSeeds([avgR / avgCount, avgG / avgCount, avgB / avgCount])
          )
        }

        const toRgb = (b: { r: number; g: number; b: number; w: number }): RGB => [
          b.r / b.w,
          b.g / b.w,
          b.b / b.w
        ]

        const primaryBucket = active[0]
        const secondaryBucket = active.find((b) => hueDistance(b.h, primaryBucket.h) >= 0.08) ?? active[1]
        const tertiaryBucket =
          active.find(
            (b) =>
              hueDistance(b.h, primaryBucket.h) >= 0.12 &&
              (!secondaryBucket || hueDistance(b.h, secondaryBucket.h) >= 0.08)
          ) ?? active[2]

        done(
          buildPaletteFromSeeds(
            toRgb(primaryBucket),
            secondaryBucket ? toRgb(secondaryBucket) : undefined,
            tertiaryBucket ? toRgb(tertiaryBucket) : undefined
          )
        )
      } catch {
        // Canvas tainted by CORS
        done(DEFAULT_PALETTE)
      }
    }

    img.onerror = () => {
      clearTimeout(timer)
      resolve(DEFAULT_PALETTE)
    }

    img.src = artworkUrl
  })
}

export function paletteToCssVars(p: AmbientPalette): Record<string, string> {
  return {
    '--aura-dom': p.dominant,
    '--aura-sec': p.secondary,
    '--aura-ter': p.tertiary,
    '--aura-accent': p.accent,
    '--aura-highlight': p.highlight,
    '--aura-deep': p.deep,
    '--aura-surface': p.surface,
    '--aura-dom-rgb': p.rgb.dominant.join(', '),
    '--aura-sec-rgb': p.rgb.secondary.join(', '),
    '--aura-ter-rgb': p.rgb.tertiary.join(', '),
    '--aura-accent-rgb': p.rgb.accent.join(', '),
    '--aura-highlight-rgb': p.rgb.highlight.join(', ')
  }
}
