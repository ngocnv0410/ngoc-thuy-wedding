import { seeded } from './random'

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const cubic = (t: number, a: number, b: number, c: number, d: number) => {
  const s = 1 - t
  return a * s ** 3 + 3 * b * s * s * t + 3 * c * s * t * t + d * t ** 3
}

export function makeChampagnePainter(ctx: CanvasRenderingContext2D, width: number, height: number, blur = true) {
  const compact = width <= 640
  const supportsBlur = blur && typeof ctx.filter === 'string'
  const random = seeded(219)
  const dust = Array.from({ length: compact ? 38 : 86 }, (_, index) => ({
    at: random.next(),
    offset: (random.next() + random.next() - 1) * (compact ? 11 : 21),
    size: random.range(0.3, compact ? 0.95 : 1.35),
    alpha: random.range(0.14, 0.64),
    color: index % 4 === 0 ? '#fff8dc' : '#bc894d',
  }))
  const glints = compact ? [0.76] : [0.44, 0.74, 0.89]
  const traceSteps = 34
  const points = Array.from({ length: traceSteps + 1 }, () => ({ x: 0, y: 0 }))
  const xAt = (t: number) => width * cubic(t, -0.08, 0.25, 0.66, 1.06)
  const yAt = (t: number) => height * cubic(t, 0.83, compact ? 0.84 : 0.94, 0.14, 0.19)
  const trace = (offset = 0) => {
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    for (let index = 1; index <= traceSteps; index++) {
      const { x, y } = points[index]
      ctx.lineTo(x, y + offset * Math.sin(index / traceSteps * Math.PI))
    }
  }

  return (progress: number, intensity: number) => {
    ctx.clearRect(0, 0, width, height)
    const length = compact ? 0.34 : 0.38
    // Start with a short trace crossing the left edge and let the entire tail exit to the right.
    const head = progress * (1 + length)
    const start = clamp(head - length)
    const end = clamp(head)
    const opacity = intensity * Math.min(1, progress * 11, (1 - progress) * 9)
    if (end <= start || opacity <= 0) return
    const at = (fraction: number) => start + (end - start) * fraction
    for (let index = 0; index <= traceSteps; index++) {
      const t = at(index / traceSteps)
      points[index].x = xAt(t)
      points[index].y = yAt(t)
    }

    const first = points[0]
    const last = points[traceSteps]
    const champagne = ctx.createLinearGradient(first.x, first.y, last.x, last.y)
    champagne.addColorStop(0, '#bf894900')
    champagne.addColorStop(0.33, '#cc9a557f')
    champagne.addColorStop(0.68, '#dcb777bd')
    champagne.addColorStop(0.93, '#e4bc7763')
    champagne.addColorStop(1, '#e4bc7700')

    ctx.save()
    ctx.lineCap = 'round'
    ctx.globalAlpha = opacity
    ctx.strokeStyle = champagne
    trace()
    if (supportsBlur) {
      ctx.lineWidth = compact ? 12 : 18
      ctx.filter = `blur(${compact ? 7 : 10}px)`
      ctx.stroke()
      ctx.filter = 'blur(2px)'
      ctx.lineWidth = compact ? 2.9 : 5.5
      ctx.stroke()
      ctx.filter = 'none'
    }
    ctx.lineWidth = compact ? 0.85 : 1.25
    ctx.stroke()

    ctx.globalAlpha = opacity * 0.5
    ctx.lineWidth = 0.8
    trace(compact ? 5 : 10)
    ctx.stroke()

    const pearl = ctx.createLinearGradient(first.x, first.y, last.x, last.y)
    pearl.addColorStop(0, '#fff4d800')
    pearl.addColorStop(0.44, '#fff4d852')
    pearl.addColorStop(0.76, '#fffef0ef')
    pearl.addColorStop(1, '#fffef000')
    ctx.globalAlpha = opacity
    ctx.strokeStyle = pearl
    ctx.lineWidth = compact ? 0.8 : 1.35
    trace()
    ctx.stroke()

    for (const mote of dust) {
      const t = at(mote.at)
      ctx.globalAlpha = opacity * mote.alpha * Math.sin(mote.at * Math.PI)
      ctx.fillStyle = mote.color
      ctx.beginPath()
      ctx.arc(xAt(t), yAt(t) + mote.offset, mote.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = opacity * 0.84
    for (const fraction of glints) {
      const t = at(fraction)
      const x = xAt(t)
      const y = yAt(t)
      const radius = compact ? 3.4 : 5.4
      const spread = radius * 3
      const halo = ctx.createRadialGradient(x, y, 0, x, y, spread)
      halo.addColorStop(0, '#fffbed')
      halo.addColorStop(0.35, '#efd29880')
      halo.addColorStop(1, '#d7a75d00')
      ctx.fillStyle = halo
      ctx.fillRect(x - spread, y - spread, spread * 2, spread * 2)
      ctx.fillStyle = '#fffae6'
      ctx.beginPath()
      ctx.moveTo(x, y - radius)
      ctx.quadraticCurveTo(x + 0.8, y - 0.6, x + radius * 0.68, y)
      ctx.quadraticCurveTo(x + 0.8, y + 0.6, x, y + radius)
      ctx.quadraticCurveTo(x - 0.8, y + 0.6, x - radius * 0.68, y)
      ctx.quadraticCurveTo(x - 0.8, y - 0.6, x, y - radius)
      ctx.fill()
    }
    ctx.restore()
  }
}
