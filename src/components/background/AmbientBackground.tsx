import { useEffect, useRef, useState } from 'react'

import type { CSSProperties } from 'react'

interface AmbientBackgroundProps {
  artworkUrl: string | null
  artworkVisible: boolean
  artworkOpacity: number
  artworkScale: number
  intensity: number
  blurPx: number
  darkness: number
  gradientOverlay: number
  particlesEnabled: boolean
  animationSpeed: number
  paused: boolean
}

export function AmbientBackground({
  artworkUrl,
  artworkVisible,
  artworkOpacity,
  artworkScale,
  intensity,
  blurPx,
  darkness,
  gradientOverlay,
  particlesEnabled,
  animationSpeed,
  paused
}: AmbientBackgroundProps) {
  const [layers, setLayers] = useState<{ a: string | null; b: string | null; active: 'a' | 'b' }>({
    a: artworkUrl,
    b: null,
    active: 'a'
  })
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    setLayers((prev) => {
      const current = prev.active === 'a' ? prev.a : prev.b
      if (current === artworkUrl) return prev
      if (prev.active === 'a') {
        return { a: prev.a, b: artworkUrl, active: 'b' }
      }
      return { a: artworkUrl, b: prev.b, active: 'a' }
    })
  }, [artworkUrl])

  // Subtle GPU-friendly ambient dust particles
  useEffect(() => {
    if (!particlesEnabled) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    const sizeCanvas = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    sizeCanvas()

    const onResize = () => {
      sizeCanvas()
    }
    window.addEventListener('resize', onResize, { passive: true })

    const count = Math.min(38, Math.max(18, Math.round(width / 80)))
    const dots = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -0.06 - Math.random() * 0.16,
      alpha: 0.14 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2
    }))

    let rafId = 0
    let last = 0

    const draw = (ts: number) => {
      rafId = requestAnimationFrame(draw)
      if (paused || document.hidden) return
      if (ts - last < 33) return // ~30 fps cap to keep GPU whisper-quiet
      last = ts

      ctx.clearRect(0, 0, width, height)
      const speed = Math.max(0.4, Math.min(2, animationSpeed))
      const accent = getComputedStyle(document.documentElement)
        .getPropertyValue('--aura-highlight-rgb')
        .trim() || '236, 230, 250'

      for (const d of dots) {
        d.x += d.vx * speed
        d.y += d.vy * speed
        d.phase += 0.012 * speed
        if (d.y < -12) {
          d.y = height + 12
          d.x = Math.random() * width
        }
        if (d.x < -12) d.x = width + 12
        if (d.x > width + 12) d.x = -12

        const a = d.alpha * (0.65 + 0.35 * Math.sin(d.phase)) * Math.max(0.25, intensity)
        ctx.beginPath()
        ctx.fillStyle = `rgba(${accent}, ${a.toFixed(3)})`
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    rafId = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
    }
  }, [particlesEnabled, animationSpeed, intensity, paused])

  const artOpacity = artworkVisible ? Math.max(0, Math.min(1, artworkOpacity)) : 0
  const orbOpacity = Math.max(0.08, Math.min(0.9, intensity * 0.76))
  const darknessOpacity = Math.max(0, Math.min(0.94, darkness))
  const gradientOpacity = Math.max(0, Math.min(1, gradientOverlay))
  const speedDur = Math.max(0.5, animationSpeed)
  const artScaleVar = { '--art-scale': Math.max(1, Math.min(1.5, artworkScale)) } as CSSProperties

  return (
    <div className="ambient-root" style={artScaleVar} aria-hidden="true">
      {/* Crossfading enlarged blurred album artwork layers */}
      <div
        className={`ambient-art-layer ${paused ? 'is-paused' : ''}`}
        style={{
          backgroundImage: layers.a ? `url("${layers.a}")` : 'none',
          opacity: layers.active === 'a' && layers.a ? artOpacity : 0,
          filter: `blur(${blurPx}px) saturate(1.26) brightness(0.76)`,
          animationDuration: `${Math.round(38 / speedDur)}s`
        }}
      />
      <div
        className={`ambient-art-layer ${paused ? 'is-paused' : ''}`}
        style={{
          backgroundImage: layers.b ? `url("${layers.b}")` : 'none',
          opacity: layers.active === 'b' && layers.b ? artOpacity : 0,
          filter: `blur(${blurPx}px) saturate(1.26) brightness(0.76)`,
          animationDuration: `${Math.round(42 / speedDur)}s`
        }}
      />

      {/* Dynamic colour orbs */}
      <div
        className={`ambient-orb one ${paused ? 'is-paused' : ''}`}
        style={{ opacity: orbOpacity, animationDuration: `${Math.round(28 / speedDur)}s` }}
      />
      <div
        className={`ambient-orb two ${paused ? 'is-paused' : ''}`}
        style={{ opacity: orbOpacity * 0.9, animationDuration: `${Math.round(34 / speedDur)}s` }}
      />
      <div
        className={`ambient-orb three ${paused ? 'is-paused' : ''}`}
        style={{ opacity: orbOpacity * 0.65, animationDuration: `${Math.round(40 / speedDur)}s` }}
      />

      {/* Gradient overlay & darkness control */}
      <div className="ambient-gradient-overlay" style={{ opacity: gradientOpacity }} />
      <div className="ambient-darkness" style={{ opacity: darknessOpacity * 0.62 }} />

      {/* Readability scrim & subtle grain */}
      <div className="ambient-scrim" style={{ opacity: 0.35 + darknessOpacity * 0.65 }} />
      <div className="ambient-grain" />

      {particlesEnabled && <canvas ref={canvasRef} className="ambient-particles" />}
    </div>
  )
}
