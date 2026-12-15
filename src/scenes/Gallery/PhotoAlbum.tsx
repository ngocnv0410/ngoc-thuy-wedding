import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ResponsivePicture } from '../../components/ResponsivePicture'
import type { Photo } from '../../content/types'
import { prefersMotion } from '../../motion/useMotion'
import { openLightbox } from './lightbox'
import styles from './Gallery.module.css'

function Arrow() {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  )
}

export function PhotoAlbum({ photos }: { photos: Photo[] }) {
  const [active, setActive] = useState(0)
  const main = useRef<HTMLButtonElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const count = photos.length
  const wrap = (index: number) => (index + count) % count

  useEffect(() => {
    const rail = strip.current
    const thumb = rail?.children[active] as HTMLElement | undefined
    if (!rail || !thumb) return
    // Scroll only the thumbnails. The page should stay still even when the viewer closes.
    rail.scrollTo({
      left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2,
      behavior: prefersMotion() ? 'smooth' : 'instant',
    })
  }, [active])

  function open() {
    openLightbox(photos, active, setActive, () => main.current?.focus({ preventScroll: true }))
      .catch(() => window.open(photos[active].image.img.src, '_blank', 'noopener'))
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = wrap(active - 1); break
      case 'ArrowRight': next = wrap(active + 1); break
      case 'Home': next = 0; break
      case 'End': next = count - 1; break
      default: return
    }
    event.preventDefault()
    setActive(next)
    if (strip.current?.contains(event.target as Node)) {
      const thumb = strip.current.children[next] as HTMLButtonElement
      thumb.focus({ preventScroll: true })
    } else if (event.target === main.current) {
      requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
    }
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    swiped.current = false
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    const target = (event.target as Element).closest('button') ?? event.currentTarget
    target.setPointerCapture(event.pointerId)
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (start?.id !== event.pointerId) return
    drag.current = null
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < Math.max(32, Math.abs(dy) * 1.2)) return
    swiped.current = true
    setActive(wrap(active + (dx < 0 ? 1 : -1)))
  }

  return (
    <div role="group" aria-label="Album ảnh cưới" onKeyDown={navigate}>
      <div
        className={styles.stage}
        data-wide={photos[active].role === 'landscape'}
        onPointerDown={startDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => { drag.current = null }}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (swiped.current && event.detail) event.stopPropagation()
        }}
      >
        {(count > 1 ? [-1, 0, 1] : [0]).map((slot) => {
          const index = wrap(active + slot)
          const photo = photos[index]
          const current = slot === 0
          return (
            <button
              type="button"
              key={count === 2 ? slot : index}
              ref={current ? main : undefined}
              className={styles.print}
              data-slot={slot}
              tabIndex={current ? 0 : -1}
              aria-label={current ? `Xem ảnh lớn, ${photo.alt}` : `Chọn ảnh ${index + 1}, ${photo.alt}`}
              onClick={current ? open : () => setActive(index)}
            >
              <ResponsivePicture
                image={photo.image}
                alt={photo.alt}
                sizes={photo.role === 'landscape' ? '(max-width: 780px) 90vw, 700px' : '(max-width: 540px) 74vw, 400px'}
                className={styles.photo}
                style={{ objectPosition: photo.focus }}
              />
              {current && (
                <span className={styles.expand} aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" />
                  </svg>
                </span>
              )}
            </button>
          )
        })}
      </div>
      {count > 1 && (
        <>
          <div className={styles.controls}>
            <button type="button" aria-label="Ảnh trước" onClick={() => setActive(wrap(active - 1))}><Arrow /></button>
            <span className={styles.counter} aria-live="polite" aria-atomic="true">
              <span className="visually-hidden">Ảnh </span>
              {String(active + 1).padStart(2, '0')}
              <span className={styles.track} aria-hidden="true"><span style={{ width: `${100 * (active + 1) / count}%` }} /></span>
              <span className="visually-hidden"> trên </span>
              <span className={styles.total}>{String(count).padStart(2, '0')}</span>
            </span>
            <button type="button" aria-label="Ảnh sau" onClick={() => setActive(wrap(active + 1))}><Arrow /></button>
          </div>
          <div ref={strip} className={styles.strip} role="group" aria-label="Chọn ảnh">
            {photos.map((photo, index) => (
              <button
                type="button"
                key={index}
                data-photo-index={index}
                tabIndex={active === index ? 0 : -1}
                aria-current={active === index ? 'true' : undefined}
                aria-label={`Ảnh ${index + 1}, ${photo.alt}`}
                onClick={active === index ? open : () => setActive(index)}
              >
                <ResponsivePicture image={photo.image} sizes="64px" alt="" className={styles.photo} style={{ objectPosition: photo.focus }} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
