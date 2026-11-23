import type { CSSProperties } from 'react'
import { useVisibleMotion } from '../../motion/useVisibleMotion'
import { BotanicalFoil } from './BotanicalFoil'
import styles from './BotanicalCorner.module.css'

export type BotanicalCornerName = 'top-left' | 'bottom-right'
export type BotanicalVariant = 'cover' | 'section' | 'compact' | 'photo'

/** A transparent floral branch; its optional foil ribbon never participates in layout. */
export function BotanicalCorner({ corner, variant = 'section', index = 0, shimmer = false }: {
  corner: BotanicalCornerName; variant?: BotanicalVariant; index?: number; shimmer?: boolean
}) {
  const { ref, active } = useVisibleMotion<HTMLSpanElement>()
  const artwork = corner === 'bottom-right' ? 'botanical-floral-calla-bottom' : 'botanical-floral-calla'
  const base = `${import.meta.env.BASE_URL}images/decor/${artwork}`
  const sizes = {
    cover: '(min-width: 1400px) 560px, (max-width: 560px) 224px, 40vw',
    section: '(min-width: 1375px) 440px, (max-width: 575px) 184px, 32vw',
    compact: '(min-width: 1120px) 280px, (max-width: 544px) 136px, 25vw',
    photo: '(min-width: 820px) 82px, (max-width: 640px) 64px, 10vw',
  }[variant]
  return <span ref={ref} className={styles.corner} data-corner={corner} data-variant={variant}
    data-anim="drape" data-ambient-active={active} aria-hidden="true"
    style={{ '--botanical-delay': `${-index * 3}s` } as CSSProperties}>
    <span className={styles.sway}>
      <img src={`${base}.webp`} srcSet={`${base}-320.webp 320w, ${base}.webp 640w, ${base}-960.webp 960w`}
        sizes={sizes}
        width="640" height="747" alt="" loading="lazy" decoding="async" />
      {shimmer && <BotanicalFoil active={active} phase={index} />}
    </span>
  </span>
}
