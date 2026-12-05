import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { DanceId } from '../../content/types'
import { music } from '../../lib/music'
import { frameAt, frameRect, type SpriteClip } from './frames'
import { decodeAtlas, type DecodedAtlas } from './atlas'
import styles from './DanceStage.module.css'

export function DanceStage({ dance, layout = 'couple', brideFirst = false, fallback, className }: {
  dance: DanceId; layout?: 'couple' | 'hosts'; brideFirst?: boolean; fallback: ReactNode; className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const element = canvas.current!
    // StrictMode can remount the effect after cleanup released the backing store.
    element.width = 512; element.height = 384
    const context = element.getContext('2d')
    if (!context) return
    const abort = new AbortController()
    const base = `${import.meta.env.BASE_URL}dance/${dance}/`
    const images = new Map<string, DecodedAtlas>()
    const failures = new Map<string, { count: number; retryAt: number }>()
    let loading: { name: string; controller: AbortController } | undefined
    let clip: SpriteClip | undefined, disposed = false, visible = false, lost = false, raf = 0, last = -1
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let desired = new Set<string>()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    setReady(false)
    const active = () => visible && !lost && !document.hidden && !element.closest('[inert]')
    const release = () => {
      desired.clear()
      loading?.controller.abort()
      images.forEach(image => image.close())
      images.clear()
      last = -1
    }
    const request = (name: string) => {
      // Serialize fetch/decode to bound peak memory, including after seeks.
      if (loading || images.has(name)) return
      const failure = failures.get(name)
      if (failure && (failure.count >= 3 || failure.retryAt > performance.now())) return
      const controller = new AbortController()
      loading = { name, controller }
      fetch(base + name, { signal: controller.signal }).then(r => {
        if (!r.ok) throw new Error('Atlas unavailable')
        return r.blob()
      }).then(decodeAtlas).then(image => {
        if (disposed || controller.signal.aborted || !desired.has(name)) image.close()
        else { images.set(name, image); failures.delete(name) }
      }).catch(() => {
        if (disposed || controller.signal.aborted) return
        const count = (failures.get(name)?.count ?? 0) + 1
        failures.set(name, { count, retryAt: performance.now() + 1000 * count })
      }).finally(() => {
        loading = undefined
        if (!disposed) wake()
      })
    }
    const draw = () => {
      raf = 0
      if (disposed || !clip || !active()) return
      const current = clip
      const frame = frameAt(current, reduced.matches ? 0 : music.currentTime)
      const rect = frameRect(current, frame)
      const who = brideFirst ? ['bride','groom'] as const : ['groom','bride'] as const
      const layers = 'atlases' in current ? [current.atlases] : who.map(actor => current.actors[actor])
      const next = (rect.atlas + 1) % layers[0].length
      // Current layers have priority over prefetch. Retain only this sheet and the next.
      desired = new Set([ ...layers.map(a => a[rect.atlas]), ...layers.map(a => a[next]) ])
      if (loading && !desired.has(loading.name)) loading.controller.abort()
      for (const [name, image] of images) if (!desired.has(name)) { image.close(); images.delete(name) }
      for (const name of desired) request(name)
      const bitmaps = layers.map(atlases => images.get(atlases[rect.atlas]))
      if (bitmaps.every(Boolean) && last !== frame) {
        context.clearRect(0,0,element.width,element.height)
        if ('atlases' in current) {
          context.save()
          if (brideFirst) { context.translate(element.width, 0); context.scale(-1, 1) }
          context.drawImage(bitmaps[0]!.source, rect.x, rect.y, current.width, current.height, 0, 0, element.width, element.height)
          context.restore()
        } else {
          bitmaps.forEach((image, i) => context.drawImage(image!.source, rect.x, rect.y, current.width, current.height, i * 224 - 8, -34, 304, 456))
        }
        last = frame
        element.dataset.frame = String(frame)
        setReady(true)
      }
      // Preserve the last painted frame through buffering, seeks and recoverable errors.
      clearTimeout(retryTimer)
      const retryAt = Math.min(...[...desired].filter(name => !images.has(name)).map(name => {
        const failure = failures.get(name)
        return failure && failure.count < 3 ? failure.retryAt : Infinity
      }))
      if (Number.isFinite(retryAt)) retryTimer = setTimeout(wake, Math.max(50, retryAt - performance.now()))
      if (music.advancing && !reduced.matches) raf = requestAnimationFrame(draw)
    }
    function wake() {
      if (disposed) return
      if (!active()) {
        cancelAnimationFrame(raf); raf = 0
        clearTimeout(retryTimer)
        release()
      } else if (!raf) raf = requestAnimationFrame(draw)
    }
    const online = () => { failures.clear(); wake() }
    const contextLost = (event: Event) => { event.preventDefault(); lost = true; wake(); setReady(false) }
    const contextRestored = () => { lost = false; wake() }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() }, { rootMargin: '160px' })
    observer.observe(element)
    const opening = new MutationObserver(wake)
    opening.observe(document.documentElement, { attributes:true, attributeFilter:['data-opening'] })
    const unsubscribe = music.subscribe(wake)
    document.addEventListener('visibilitychange',wake)
    window.addEventListener('online', online)
    element.addEventListener('contextlost', contextLost)
    element.addEventListener('contextrestored', contextRestored)
    reduced.addEventListener('change',wake)
    // Revalidate the manifest so an older Safari cache cannot refer to removed sheets.
    fetch(base+'manifest.json',{signal:abort.signal,cache:'no-cache'}).then(r => { if(!r.ok) throw new Error('Manifest unavailable'); return r.json() }).then(data => {
      if(disposed) return
      clip=data; wake()
    }).catch(() => { /* Keep fallback and music controls. */ })
    return () => {
      disposed=true; abort.abort(); cancelAnimationFrame(raf); clearTimeout(retryTimer)
      unsubscribe(); observer.disconnect(); opening.disconnect(); release()
      document.removeEventListener('visibilitychange',wake)
      window.removeEventListener('online', online)
      element.removeEventListener('contextlost', contextLost)
      element.removeEventListener('contextrestored', contextRestored)
      reduced.removeEventListener('change',wake)
      // Release the backing store when replay unmounts the invitation.
      element.width = 0; element.height = 0
    }
  },[dance,brideFirst])
  return <span className={[styles.stage,className].filter(Boolean).join(' ')} data-layout={layout} data-dance-2d={dance} data-ready={ready} aria-hidden="true">
    <span className={styles.fallback}>{fallback}</span>
    <canvas ref={canvas} width={512} height={384} className={styles.canvas}/>
  </span>
}
