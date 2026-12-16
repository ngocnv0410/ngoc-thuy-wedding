import { useEffect, useRef } from 'react'
import { makeChampagnePainter } from './champagnePaint'
import { compactEffects } from '../../lib/rendering'
import styles from './ChampagneSweep.module.css'

const SWEEP_MS = 4000
const COVER_DELAY_MS = 1000
const SWEEP_REST_MS = 4000
const SCROLL_SETTLE_MS = 300
const FRAME_INTERVAL_MS = 1000 / 30

export function ChampagneSweep() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const chapters = [...canvas.parentElement!.querySelectorAll<HTMLElement>(':scope > section[id]')]
    const context = canvas.getContext('2d')
    if (!context) return

    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const compact = compactEffects()
    const interval = compact ? 1000 / 20 : FRAME_INTERVAL_MS
    const completed = new Set<HTMLElement>()
    let chapter: HTMLElement | undefined
    let frame: number | undefined
    let timer: number | undefined
    let lastScroll = -Infinity
    let readyAt = performance.now() + COVER_DELAY_MS
    let lastPaint = -Infinity
    let elapsed = 0
    let origin = 0
    let painted = false
    let width = 0
    let height = 0
    let paint: ReturnType<typeof makeChampagnePainter>

    function resize() {
      const bounds = canvas.getBoundingClientRect()
      if (width === bounds.width && height === bounds.height) return
      width = bounds.width
      height = bounds.height
      if (!width || !height) return
      const ratio = Math.min(devicePixelRatio || 1, compact ? 1 : 1.5)
      canvas.width = Math.ceil(width * ratio)
      canvas.height = Math.ceil(height * ratio)
      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
      paint = makeChampagnePainter(context!, width, height, !compact)
    }

    function stop() {
      if (frame !== undefined) {
        cancelAnimationFrame(frame)
        frame = undefined
        elapsed = Math.min(SWEEP_MS, performance.now() - origin)
      }
      canvas.dataset.running = 'false'
      if (painted) context!.clearRect(0, 0, width, height)
      painted = false
    }

    function schedule(delay: number) {
      timer = window.setTimeout(sync, Math.max(0, delay))
    }

    function tick(now: number) {
      if (now - origin >= SWEEP_MS) {
        stop()
        elapsed = 0
        if (chapter && chapter.id !== 'bia') completed.add(chapter)
        readyAt = now + SWEEP_REST_MS
        schedule(SWEEP_REST_MS)
        return
      }
      if (now - lastPaint >= interval - 1) {
        paint(Math.max(0, (now - origin) / SWEEP_MS), chapter?.id === 'bia' ? 1 : 0.64)
        lastPaint = now
        painted = true
      }
      frame = requestAnimationFrame(tick)
    }

    function sync() {
      window.clearTimeout(timer)
      if (motion.matches || document.hidden || document.querySelector('dialog[open], .pswp')) {
        stop()
        return
      }
      // On touch screens prioritize scrolling; resume the same sweep after settling.
      if (frame !== undefined) return

      const now = performance.now()
      const settle = lastScroll + SCROLL_SETTLE_MS - now
      if (settle > 0) {
        schedule(settle)
        return
      }

      const focusLine = innerHeight * 0.5
      const visible = chapters.find((element) => {
        const box = element.getBoundingClientRect()
        return box.top <= focusLine && box.bottom > focusLine
      })
      if (visible !== chapter) {
        chapter = visible
        elapsed = 0
      }
      if (!chapter || completed.has(chapter) || chapter.hasAttribute('data-dance-cover')) return
      if (now < readyAt) {
        schedule(readyAt - now)
        return
      }
      if (!width || !height) resize()
      if (!width || !height) return
      origin = now - elapsed
      lastPaint = -Infinity
      canvas.dataset.chapter = chapter.id
      canvas.dataset.running = 'true'
      frame = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      lastScroll = performance.now()
      if (compact && frame !== undefined) stop()
      if (frame === undefined) sync()
    }
    const onResize = () => {
      resize()
      sync()
    }
    const modalObserver = new MutationObserver((records) => {
      // Gift uses a native dialog. PhotoSwipe mounts and removes its root directly under body.
      if (records.some((record) => record.type === 'attributes' ||
        [...record.addedNodes, ...record.removedNodes].some((node) => node instanceof Element && node.matches('.pswp')))) sync()
    })
    modalObserver.observe(document.body, { childList: true })
    for (const dialog of document.querySelectorAll('main dialog')) {
      modalObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    const sizeObserver = new ResizeObserver(onResize)
    sizeObserver.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    motion.addEventListener('change', onResize)
    onResize()

    return () => {
      stop()
      window.clearTimeout(timer)
      modalObserver.disconnect()
      sizeObserver.disconnect()
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', sync)
      motion.removeEventListener('change', onResize)
      canvas.width = 0; canvas.height = 0
    }
  }, [])

  return <canvas ref={ref} className={styles.sweep} data-champagne-sweep data-running="false" aria-hidden="true" />
}
