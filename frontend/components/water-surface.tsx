'use client'

import { useEffect, useRef } from 'react'

export function WaterSurface() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 1
    let height = 1
    let frame = 0
    let visible = false

    function paint(time: number) {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)
      const seconds = time / 1000
      const gradient = ctx.createLinearGradient(0, height * .25, width, height * .8)
      gradient.addColorStop(0, 'rgba(105, 105, 232, .34)')
      gradient.addColorStop(.48, 'rgba(157, 139, 255, .67)')
      gradient.addColorStop(.8, 'rgba(91, 236, 222, .70)')
      gradient.addColorStop(1, 'rgba(58, 186, 195, .09)')
      ctx.strokeStyle = gradient

      for (let row = 0; row < 65; row++) {
        const depth = row / 64
        const perspective = depth ** 1.65
        const horizon = height * (.34 + perspective * .68)
        ctx.globalAlpha = .16 + Math.sin(depth * Math.PI) * .72
        ctx.lineWidth = row % 7 === 0 ? 1.35 : .65
        ctx.beginPath()
        for (let column = 0; column <= 92; column++) {
          const u = column / 92
          const x = u * width
          const swell = Math.sin(u * 8.7 + depth * 10 - seconds * .75)
          const reflection = Math.sin(u * 15 - depth * 15.5 + seconds * .45)
          const crest = Math.exp(-((u - .70) ** 2) / .078)
          const y = horizon + (swell * .08 + reflection * .025) * height * (.34 + crest * 1.12) * (.45 + depth)
          if (column === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    function tick(time: number) {
      paint(time)
      frame = requestAnimationFrame(tick)
    }

    function updateMotion() {
      cancelAnimationFrame(frame)
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick)
      else if (reduced.matches) paint(0)
    }

    const size = new ResizeObserver(([entry]) => {
      width = Math.max(1, entry.contentRect.width)
      height = Math.max(1, entry.contentRect.height)
      const scale = Math.min(window.devicePixelRatio || 1, 1.75)
      element.width = Math.round(width * scale)
      element.height = Math.round(height * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      paint(reduced.matches ? 0 : performance.now())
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
  }, [])

  return <canvas ref={canvas} className="water-surface" aria-hidden="true" />
}
