import { useEffect, type RefObject } from 'react'
import type * as Runtime from './runtime'
import { compactEffects } from '../lib/rendering'

export type SceneKey = Runtime.SceneKey
type RuntimeModule = typeof Runtime

let loading: Promise<RuntimeModule> | undefined

/** Khách không bật "giảm chuyển động". */
export function prefersMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches
}

/**
 * Tải chunk motion (GSAP + toàn bộ animation) — chỉ một lần, song song với lần render đầu,
 * không nằm trong JS khởi đầu.
 */
export function loadMotion(): Promise<RuntimeModule> {
  loading ??= import('./runtime')
  return loading
}

/** Như `loadMotion` nhưng bỏ cuộc sau `ms` — dùng khi khách đang chờ (ví dụ vừa bấm "Mở thiệp"). */
export function loadMotionWithin(ms: number): Promise<RuntimeModule> {
  return Promise.race([
    loadMotion(),
    new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('motion timeout')), ms)),
  ])
}

/**
 * Gắn animation của một scene khi chunk motion đã tải. Khi reduced-motion: không tải gì,
 * nội dung hiển thị tĩnh.
 */
export function useSceneMotion(ref: RefObject<HTMLElement | null>, key: SceneKey) {
  useEffect(() => {
    if (!prefersMotion()) return
    const node = ref.current
    if (!node) return
    let dispose: (() => void) | undefined
    let cancelled = false
    let mounted = false
    let observer: IntersectionObserver | undefined
    let opening: MutationObserver | undefined
    const mount = () => {
      if (cancelled || mounted) return
      mounted = true
      observer?.disconnect(); opening?.disconnect()
      loadMotion()
        .then((runtime) => {
          if (!cancelled) dispose = runtime.mountScene(key, node)
        })
        .catch(() => {
          // Failed decorative motion must leave the content readable.
          delete document.documentElement.dataset.motion
        })
    }
    if (key === 'hero' || !compactEffects()) mount()
    else {
      // Build only nearby timelines on mobile, after the opening unlocks the invitation.
      let near = false
      const update = () => { if (near && !node.closest('[inert]')) mount() }
      observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; update() }, { rootMargin: '240px' })
      opening = new MutationObserver(update)
      opening.observe(document.documentElement, { attributes: true, attributeFilter: ['data-opening'] })
      observer.observe(node)
    }
    return () => {
      cancelled = true
      observer?.disconnect(); opening?.disconnect()
      dispose?.()
    }
  }, [ref, key])
}

/**
 * Chuyển tới một chương: cuộn mượt (chunk motion) rồi đưa focus vào chương để bàn phím và trình
 * đọc màn hình đi tiếp từ đó. Reduced-motion hoặc chưa tải được motion: nhảy thẳng.
 */
export function goToSection(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  const arrive = () => {
    history.replaceState(null, '', `#${id}`)
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true })
  }
  const jumpNow = () => {
    target.scrollIntoView({ behavior: 'instant', block: 'start' })
    arrive()
  }
  if (!prefersMotion()) {
    jumpNow()
    return
  }
  if (compactEffects()) {
    // Native touch scrolling stays on the browser's scrolling path, even if JS is busy.
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    arrive()
    return
  }
  loadMotionWithin(1000)
    .then((runtime) => runtime.scrollToSection(target, arrive))
    .catch(jumpNow)
}

/** Khoá cuộn trang (trong lúc màn mở cửa đang hiện). */
export function lockScroll(locked: boolean) {
  document.documentElement.style.overflow = locked ? 'hidden' : ''
  if (prefersMotion()) {
    loadMotion()
      .then((runtime) => runtime.setScrollLocked(locked))
      .catch(() => {})
  }
}
