import { useEffect, useRef } from 'react'
import glyphinMark from './assets/glyphin-mark.svg'

type Point = [number, number, number]

// Use the logo outline for the two faces of the 3D cast.
const outline = [
  [24, 3], [42, 13.4], [42, 19], [34.8, 19], [34.8, 17.5], [24, 11.2],
  [13.2, 17.5], [13.2, 30.5], [24, 36.8], [34.8, 30.5], [34.8, 27.6],
  [24, 27.6], [24, 21], [42, 21], [42, 34.6], [24, 45], [6, 34.6], [6, 13.4],
]
const face = (depth: number): Point[] => outline.map(([x, y]) => [(x - 24) / 24, (y - 24) / 24, depth])
const frontFace = face(.16)
const backFace = face(-.16)

export function Glyph() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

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
      const unit = Math.min(width, height) * .33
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
      glow.addColorStop(0, '#a574201f')
      glow.addColorStop(1, '#a5742000')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      const back = backFace.map(project)
      const front = frontFace.map(project)
      ctx.lineWidth = Math.max(1, unit * .008)
      shape(back, '#483015', '#91672d')
      const sides = front.map((point, index) => {
        const next = (index + 1) % front.length
        return [point, front[next], back[next], back[index]]
      }).sort((a, b) => a.reduce((depth, point) => depth + point[2], 0) - b.reduce((depth, point) => depth + point[2], 0))
      const metal = ctx.createLinearGradient(centerX - unit, centerY - unit, centerX + unit, centerY + unit)
      metal.addColorStop(0, '#ac7431')
      metal.addColorStop(.45, '#d79637')
      metal.addColorStop(.7, '#754714')
      metal.addColorStop(1, '#b57d36')
      for (const side of sides) shape(side, metal, '#d6993e80')

      const gold = ctx.createLinearGradient(centerX - unit * .64, centerY - unit, centerX + unit * .5, centerY + unit)
      gold.addColorStop(0, '#f2c571')
      gold.addColorStop(.26, '#fde7b0')
      gold.addColorStop(.51, '#d8a33e')
      gold.addColorStop(.72, '#ffda80')
      gold.addColorStop(1, '#bf8028')
      shape(front, gold, '#ffe7a9')
      if (!rendered) {
        canvas.dataset.rendered = 'true'
        rendered = true
      }
      if (visible && !media.matches && !document.hidden) frame = requestAnimationFrame(draw)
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
  }, [])

  return <div className="glyph" aria-hidden="true"><canvas ref={ref} /><img src={glyphinMark} alt="" /></div>
}
