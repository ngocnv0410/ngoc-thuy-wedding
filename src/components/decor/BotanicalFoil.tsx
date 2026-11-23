import { useEffect, useMemo, useRef, useState } from 'react'
import { seeded } from './random'
import styles from './BotanicalCorner.module.css'

/** Fine moving foil dust and soft halos, using the opening's champagne palette. */
export function BotanicalFoil({ active, phase }: { active: boolean; phase: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const time = useRef(phase * 3)
  const [opening, setOpening] = useState(() => document.documentElement.hasAttribute('data-opening'))
  const running = active && !opening
  const particles = useMemo(() => {
    const random = seeded(52037 + phase)
    return Array.from({ length: 440 }, (_, index) => ({
      u: random.next(), spread: random.next() + random.next() + random.next() - 1.5,
      depth: random.next(), phase: random.next() * Math.PI * 2, speed: random.range(0.6, 1.2),
      size: random.range(0.35, 1.15), star: index % 71 === 0,
    }))
  }, [phase])

  useEffect(() => {
    const sync = () => setOpening(document.documentElement.hasAttribute('data-opening'))
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-opening'] })
    sync()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !running) return
    const context = canvas.getContext('2d', { alpha: true })
    if (!context) return
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 40
    const pen = sprite.getContext('2d')
    if (!pen) return
    const glow = pen.createRadialGradient(20, 20, 0, 20, 20, 20)
    glow.addColorStop(0, '#fffef7')
    glow.addColorStop(0.13, '#fff3ce')
    glow.addColorStop(0.4, 'rgba(224,191,123,.3)')
    glow.addColorStop(1, 'rgba(224,191,123,0)')
    pen.fillStyle = glow
    pen.fillRect(0, 0, 40, 40)
    let frame = 0, width = 0, height = 0, last = performance.now() - 34
    const resize = () => {
      width = canvas.clientWidth; height = canvas.clientHeight
      const density = Math.min(devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.round(width * density))
      canvas.height = Math.max(1, Math.round(height * density))
      context.setTransform(density, 0, 0, density, 0, 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      // These slow ambient streams do not need a full-rate redraw on mobile.
      if (now - last < 1000 / 30) return
      time.current += Math.min((now - last) / 1000, 0.1)
      last = now
      context.clearRect(0, 0, width, height)
      const count = width < 300 ? 240 : particles.length
      for (let index = 0; index < count; index++) {
        const particle = particles[index]
        const t = (particle.u + time.current * 0.014 * particle.speed) % 1
        const s = 1 - t
        const spread = particle.spread * (9 + particle.depth * 17)
        // A broad curved stream wraps the inside of the large peony cluster.
        const x = (12 * s ** 3 + 3 * 88 * s * s * t + 3 * 340 * s * t * t + 624 * t ** 3 + spread) / 640 * width
        const y = (716 * s ** 3 + 3 * 480 * s * s * t + 3 * 168 * s * t * t + 42 * t ** 3 + spread * 0.6) / 747 * height
        const twinkle = 0.12 + 0.88 * ((Math.sin(time.current * particle.speed * 1.8 + particle.phase) + 1) / 2) ** 3
        const envelope = Math.sin(t * Math.PI) ** 0.4
        const alpha = twinkle * envelope * (0.35 + particle.depth * 0.55)
        const radius = 2 + particle.size * 3.3
        context.globalAlpha = alpha
        context.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2)
        context.beginPath()
        context.arc(x, y, particle.size * 0.5, 0, Math.PI * 2)
        context.fillStyle = '#b58b49'
        context.fill()
        if (particle.star && twinkle > 0.65) {
          const ray = 1.4 + twinkle
          context.globalAlpha = alpha * 0.75
          context.beginPath()
          context.moveTo(x, y - ray); context.lineTo(x, y + ray)
          context.moveTo(x - ray * 0.7, y); context.lineTo(x + ray * 0.7, y)
          context.strokeStyle = '#fff9e5'
          context.lineWidth = 0.65
          context.stroke()
        }
      }
      context.globalAlpha = 1
    }
    draw(performance.now())
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [particles, running])

  return <canvas ref={ref} className={styles.foil} data-botanical-shimmer data-running={running}
    aria-hidden="true" />
}
