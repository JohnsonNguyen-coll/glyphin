import { useEffect, useRef } from 'react'
import glyphinMark from './assets/glyphin-mark.svg'
import glyphinSource from './assets/glyphin-mark.svg?raw'

type Point = [number, number, number]

function sampleMark() {
  const logo = new DOMParser().parseFromString(glyphinSource, 'image/svg+xml')
  const viewBox = logo.querySelector<SVGSVGElement>('svg')?.viewBox.baseVal
  if (!viewBox?.width || !viewBox.height) throw new Error('Glyphin mark has no viewBox')
  const centerX = viewBox.x + viewBox.width / 2
  const centerY = viewBox.y + viewBox.height / 2
  const scale = Math.max(viewBox.width, viewBox.height) / 2
  return [...logo.querySelectorAll<SVGPathElement>('path')].map(path => {
    const length = path.getTotalLength()
    const count = Math.max(16, Math.ceil(length / 1.2))
    return Array.from({ length: count }, (_, index) => {
      const { x, y } = path.getPointAtLength(index * length / count)
      return [(x - centerX) / scale, (y - centerY) / scale] as const
    })
  })
}

export function Glyph({ paused = false }: { paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let contours
    try { contours = sampleMark() } catch { return }

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    let frame = 0
    let rendered = false
    let pointerX = 0
    let pointerY = 0
    let turn = 0
    let tilt = 0

    const draw = (time: number) => {
      const { width, height } = canvas
      const centerX = width * .51
      const centerY = height * .49
      const unit = Math.min(width, height) * .38
      turn += (pointerX - turn) * .08
      tilt += (pointerY - tilt) * .08
      const yaw = -.43 + (media.matches ? 0 : Math.sin(time * .00075) * .115 + turn)
      const pitch = -.21 + (media.matches ? 0 : Math.cos(time * .00063) * .05 + tilt)
      const project = ([x, y, z]: Point): Point => {
        const rotatedX = x * Math.cos(yaw) + z * Math.sin(yaw)
        const depth = -x * Math.sin(yaw) + z * Math.cos(yaw)
        const rotatedY = y * Math.cos(pitch) - depth * Math.sin(pitch)
        const finalDepth = y * Math.sin(pitch) + depth * Math.cos(pitch)
        const perspective = 4 / (4 - finalDepth)
        return [centerX + rotatedX * unit * perspective, centerY + rotatedY * unit * perspective, finalDepth]
      }
      const ctx = context
      const shape = (points: Point[], fill: string | CanvasGradient, edge?: string) => {
        ctx.beginPath()
        ctx.moveTo(points[0][0], points[0][1])
        for (const [x, y] of points.slice(1)) ctx.lineTo(x, y)
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
        if (edge) {
          ctx.strokeStyle = edge
          ctx.stroke()
        }
      }

      ctx.clearRect(0, 0, width, height)
      const glow = ctx.createRadialGradient(centerX, centerY, unit * .22, centerX, centerY, unit * 1.7)
      glow.addColorStop(0, '#e1a95838')
      glow.addColorStop(1, '#e1a95800')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      const metal = ctx.createLinearGradient(centerX - unit, centerY - unit, centerX + unit, centerY + unit)
      metal.addColorStop(0, '#776784')
      metal.addColorStop(.65, '#302139')
      metal.addColorStop(1, '#665372')
      const enamel = ctx.createLinearGradient(centerX - unit * .64, centerY - unit, centerX + unit * .55, centerY + unit)
      enamel.addColorStop(0, '#e6d9f7')
      enamel.addColorStop(.39, '#f9ebff')
      enamel.addColorStop(.59, '#9982ae')
      enamel.addColorStop(.8, '#bc9cd1')
      enamel.addColorStop(1, '#7e6398')
      const amber = ctx.createLinearGradient(centerX - unit, centerY - unit, centerX + unit, centerY)
      amber.addColorStop(0, '#ffe4aa')
      amber.addColorStop(.55, '#e8aa56')
      amber.addColorStop(1, '#9e5726')
      const violet = ctx.createLinearGradient(centerX - unit, centerY - unit, centerX + unit, centerY + unit)
      violet.addColorStop(0, '#e4c1f4')
      violet.addColorStop(.55, '#b596d0')
      violet.addColorStop(1, '#6e518d')
      const prism = ctx.createLinearGradient(centerX - unit * .18, centerY, centerX + unit * .18, centerY + unit * .05)
      prism.addColorStop(0, '#f9d28c')
      prism.addColorStop(.5, '#fff5dc')
      prism.addColorStop(.5, '#c88e53')
      prism.addColorStop(1, '#e9bc78')
      const frontColors = [amber, enamel, violet, prism]
      ctx.lineWidth = Math.max(1, unit * .009)
      for (const [contourIndex, contour] of contours.entries()) {
        const front = contour.map(([x, y]) => project([x, y, .12]))
        const back = contour.map(([x, y]) => project([x, y, -.14]))
        const accent = contourIndex === 0
        shape(back, accent ? '#754422' : '#432d50')
        const sides = front.map((point, index) => {
          const next = (index + 1) % front.length
          return [point, front[next], back[next], back[index]]
        }).sort((a, b) => a.reduce((depth, point) => depth + point[2], 0) - b.reduce((depth, point) => depth + point[2], 0))
        for (const side of sides) shape(side, accent ? '#ac622e' : metal)
        shape(front, frontColors[contourIndex] ?? enamel, accent ? '#ffe6b6' : '#e7d4fd')
      }
      if (!rendered) {
        canvas.dataset.rendered = 'true'
        rendered = true
      }
      if (visible && !paused && !media.matches && !document.hidden) frame = requestAnimationFrame(draw)
    }

    function render() {
      cancelAnimationFrame(frame)
      if (visible && !document.hidden) draw(performance.now())
    }

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 1.5)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio))
      render()
    })
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; render() })
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      pointerX = ((event.clientX - box.left) / box.width - .5) * .55
      pointerY = ((event.clientY - box.top) / box.height - .5) * .4
    }
    const leave = () => { pointerX = 0; pointerY = 0 }
    resize.observe(canvas)
    intersection.observe(canvas)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', leave)
    media.addEventListener('change', render)
    document.addEventListener('visibilitychange', render)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      intersection.disconnect()
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', leave)
      media.removeEventListener('change', render)
      document.removeEventListener('visibilitychange', render)
    }
  }, [paused])

  return <div className="glyph" aria-hidden="true"><canvas ref={ref} /><img src={glyphinMark} alt="" /></div>
}
