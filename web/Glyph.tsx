import { useEffect, useRef } from 'react'

type Point = [number, number, number]
const vertices: Point[] = [[0, -1.35, 0], [0, 1.35, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]]
const faces = [[0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 2], [1, 3, 2], [1, 4, 3], [1, 5, 4], [1, 2, 5]]
const shades = ['#bea2f3', '#7353ab', '#6345a2', '#9878cf', '#8d6bd1', '#4c366f', '#59467f', '#6f50a3']

export function Glyph() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    let frame = 0
    let tilt = 0
    let turn = 0
    const draw = (time = 0) => {
      const { width, height } = canvas
      const angle = media.matches ? 0.72 : time * 0.00052 + 0.72 + turn
      const pitch = 0.29 + (media.matches ? 0 : tilt)
      const unit = Math.min(width, height) * 0.245
      const project = ([x, y, z]: Point): Point => {
        const rx = x * Math.cos(angle) - z * Math.sin(angle)
        const rz = x * Math.sin(angle) + z * Math.cos(angle)
        const ry = y * Math.cos(pitch) - rz * Math.sin(pitch)
        const depth = y * Math.sin(pitch) + rz * Math.cos(pitch)
        const scale = 4 / (4 - depth)
        return [width / 2 + rx * unit * scale, height / 2 + ry * unit * scale, depth]
      }
      context.clearRect(0, 0, width, height)
      const glow = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, unit * 1.9)
      glow.addColorStop(0, '#a380df54')
      glow.addColorStop(1, '#a380df00')
      context.fillStyle = glow
      context.fillRect(0, 0, width, height)
      for (const [radius, inclination] of [[1.53, 0.34], [1.7, -0.61]]) {
        context.beginPath()
        for (let index = 0; index <= 96; index++) {
          const t = index * Math.PI / 48
          const p = project([radius * Math.cos(t), radius * Math.sin(t) * inclination, radius * Math.sin(t)])
          if (index === 0) context.moveTo(p[0], p[1])
          else context.lineTo(p[0], p[1])
        }
        context.strokeStyle = '#ae90da55'
        context.lineWidth = Math.max(1, unit / 130)
        context.stroke()
      }
      const points = vertices.map(project)
      const projected = faces.map((face, index) => ({ p: face.map(i => points[i]), color: shades[index] }))
      projected.sort((a, b) => a.p.reduce((s, p) => s + p[2], 0) - b.p.reduce((s, p) => s + p[2], 0))
      for (const { p, color } of projected) {
        const gradient = context.createLinearGradient(p[0][0], p[0][1], p[1][0], p[1][1])
        gradient.addColorStop(0, color)
        gradient.addColorStop(1, '#352144')
        context.beginPath()
        context.moveTo(p[0][0], p[0][1])
        context.lineTo(p[1][0], p[1][1])
        context.lineTo(p[2][0], p[2][1])
        context.closePath()
        context.fillStyle = gradient
        context.fill()
        context.strokeStyle = '#e7cdffad'
        context.stroke()
      }
      if (visible && !media.matches && !document.hidden) frame = requestAnimationFrame(draw)
    }
    const render = () => {
      cancelAnimationFrame(frame)
      if (visible && !document.hidden) draw(performance.now())
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 1.5)
      canvas.width = Math.max(1, canvas.clientWidth * ratio)
      canvas.height = Math.max(1, canvas.clientHeight * ratio)
      render()
    })
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; render() })
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      turn = (event.clientX - box.left - box.width / 2) * 0.0015
      tilt = (event.clientY - box.top - box.height / 2) * 0.0014
    }
    resize.observe(canvas)
    intersection.observe(canvas)
    canvas.addEventListener('pointermove', move)
    media.addEventListener('change', render)
    document.addEventListener('visibilitychange', render)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      intersection.disconnect()
      canvas.removeEventListener('pointermove', move)
      media.removeEventListener('change', render)
      document.removeEventListener('visibilitychange', render)
    }
  }, [])
  return <div className="glyph"><span aria-hidden="true">◇</span><canvas ref={ref} aria-hidden="true" /></div>
}
