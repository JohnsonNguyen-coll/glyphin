'use client'

import { useEffect, useRef } from 'react'

// Wave displacement adapted from React Bits Waves by David Haz (© 2026).
// MIT + Commons Clause license: https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md
const waveGradients = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 1], [0, -1]]
function gradientDot(column: number, row: number, x: number, y: number) {
  const a = column + 65536, b = row + 65536
  const hashX = Math.imul(1103515245, (a >>> 1) ^ b)
  const hashY = Math.imul(1103515245, (b >>> 1) ^ a)
  const [dx, dy] = waveGradients[(Math.imul(1103515245, hashX ^ (hashY >>> 3)) >>> 16) % waveGradients.length]
  return dx * x + dy * y
}

function perlin(x: number, y: number) {
  const column = Math.floor(x), row = Math.floor(y)
  const dx = x - column, dy = y - row
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const blend = ease(dx)
  const top = mix(gradientDot(column, row, dx, dy), gradientDot(column + 1, row, dx - 1, dy), blend)
  const bottom = mix(gradientDot(column, row + 1, dx, dy - 1), gradientDot(column + 1, row + 1, dx - 1, dy - 1), blend)
  return mix(top, bottom, ease(dy))
}

const openingPhases = { landing: 4, feed: 2, evidence: 6, closing: 9 }

export function WaterSurface({ variant = 'landing' }: { variant?: keyof typeof openingPhases }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const compact = variant !== 'landing'
    const openingPhase = openingPhases[variant]
    let width = 1
    let height = 1
    let frame = 0
    let visible = false
    let previousTime = 0
    let flow = openingPhase

    function paint(time: number) {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)
      const gradient = ctx.createLinearGradient(0, height * .15, width, height * .94)
      gradient.addColorStop(0, 'rgba(116, 105, 255, .28)')
      gradient.addColorStop(.42, 'rgba(177, 139, 255, .78)')
      gradient.addColorStop(.64, 'rgba(124, 156, 250, .84)')
      gradient.addColorStop(.84, 'rgba(103, 247, 230, .86)')
      gradient.addColorStop(1, 'rgba(54, 207, 198, .27)')
      ctx.strokeStyle = gradient

      const rows = compact ? 33 : 56
      const samples = Math.min(92, Math.max(42, Math.ceil(width / 15)))
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1)
        const horizon = .14 + depth ** 1.24 * .86
        ctx.globalAlpha = .21 + Math.sin(depth * Math.PI) * .64
        ctx.lineWidth = row % 6 === 0 ? 1.3 : .76
        ctx.beginPath()
        for (let column = 0; column <= samples; column++) {
          const u = column / samples * 1.14 - .07
          const turn = perlin(u * 2.45 + time * .17, depth * 2.5 - time * .06) * 10.5
          const x = (u + Math.cos(turn) * .018) * width
          const swell = Math.sin(u * 7.3 + depth * 5.4 - time * .85)
          const crest = .35 + Math.exp(-((u - .73) ** 2) / .09)
          const y = height * (horizon - u * .13 + (Math.sin(turn) * .15 + swell * .10) * crest * (.55 + depth * .5))
          if (column === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    function tick(time: number) {
      if (previousTime) flow += Math.min(time - previousTime, 48) / 1000
      previousTime = time
      paint(flow)
      frame = requestAnimationFrame(tick)
    }

    function updateMotion() {
      cancelAnimationFrame(frame)
      previousTime = 0
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick)
      else if (reduced.matches) paint(openingPhase)
    }

    const size = new ResizeObserver(([entry]) => {
      width = Math.max(1, entry.contentRect.width)
      height = Math.max(1, entry.contentRect.height)
      const scale = Math.min(window.devicePixelRatio || 1, 1.5)
      element.width = Math.round(width * scale)
      element.height = Math.round(height * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      paint(reduced.matches ? openingPhase : flow)
    })
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      updateMotion()
    })
    size.observe(element)
    viewport.observe(element)
    reduced.addEventListener('change', updateMotion)
    document.addEventListener('visibilitychange', updateMotion)
    return () => {
      size.disconnect()
      viewport.disconnect()
      reduced.removeEventListener('change', updateMotion)
      document.removeEventListener('visibilitychange', updateMotion)
      cancelAnimationFrame(frame)
    }
  }, [variant])

  return <canvas ref={canvas} className="water-surface" data-wave-variant={variant} aria-hidden="true" />
}
