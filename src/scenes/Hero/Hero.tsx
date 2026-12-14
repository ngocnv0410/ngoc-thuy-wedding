import { useRef, useState } from 'react'
import { ChibiCouple } from '../../components/chibi/Chibi'
import { ChibiStory } from '../../components/chibi/ChibiStory'
import { DanceStage } from '../../components/dance2d/DanceStage'
import { CoupleNames } from '../../components/CoupleNames'
import { DateBlock } from '../../components/DateBlock'
import { Stationery } from '../../components/decor/Stationery'
import { Divider } from '../../components/Ornament'
import { ResponsivePicture } from '../../components/ResponsivePicture'
import { Petals } from '../../components/Petals'
import type { WeddingContent } from '../../content/types'
import { orderedCouple, primaryDay, solarParts } from '../../lib/format'
import { goToSection, useSceneMotion } from '../../motion/useMotion'
import styles from './Hero.module.css'

interface HeroProps {
  content: WeddingContent
  /** Mở lại màn mở đầu (chỉ có khi màn đó không đang hiện). */
  onReplay?: () => void
}

/** Ảnh chân dung nằm trong vòm thiệp. Bộ ảnh có bản ngang dùng bìa tràn viền. */
export function Hero({ content, onReplay }: HeroProps) {
  const ref = useRef<HTMLElement>(null)
  const [photoFailed, setPhotoFailed] = useState(false)
  useSceneMotion(ref, 'hero')

  const { couple, cover } = content
  const fullBleed = cover && 'landscape' in cover
  const [first, second] = orderedCouple(couple)
  const day = primaryDay(content.days)
  const { day: date, month, year } = solarParts(day.solar)

  const masthead = (
    <p className={styles.masthead} data-anim="masthead">
      Lễ Thành Hôn
    </p>
  )
  const names = (
    <CoupleNames as="h1" id="hero-title" tabIndex={-1} first={first.givenName} second={second.givenName} size="hero" layout={fullBleed ? 'stacked' : 'inline'} className={styles.names} />
  )
  const tagline = couple.tagline && (
    <p className={styles.tagline} data-anim="meta">
      {couple.tagline}
    </p>
  )

  const quickLinks = (
    <nav className={styles.quickLinks} aria-label="Thông tin nhanh" data-anim="meta">
      <a href="#thong-tin" onClick={(event) => { event.preventDefault(); event.stopPropagation(); goToSection('thong-tin') }}>Xem lịch lễ</a>
      {content.locations.length > 0 && <a href="#dia-diem" onClick={(event) => { event.preventDefault(); event.stopPropagation(); goToSection('dia-diem') }}>Chỉ đường <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12" /></svg></a>}
    </nav>
  )

  if (fullBleed) {
    return (
      <section ref={ref} id="bia" className={styles.photoHero} aria-labelledby="hero-title" data-light="morning">
        <div className={styles.media} data-anim="media">
          <ResponsivePicture
            image={cover.landscape}
            portrait={cover.portrait}
            alt={cover.alt}
            sizes="100vw"
            priority
            className={styles.photo}
            style={{ objectPosition: cover.focus }}
            data-anim="photo"
          />
        </div>
        <div className={styles.scrim} aria-hidden="true" />
        {masthead}
        <div className={styles.overlay} data-anim="overlay">
          {names}
          <DateBlock day={day} showLunar={false} size="md" />
          {tagline}
          {quickLinks}
        </div>
        <ScrollCue />
        {onReplay && <ReplayButton onClick={onReplay} />}
      </section>
    )
  }

  return (
    <section ref={ref} id="bia" className={styles.stationery} aria-labelledby="hero-title" data-light="morning">
      <Stationery
        seed={5}
        drapes={['top-left', 'bottom-right']}
      />

      <Petals />
      <div className={styles.composition}>
        <div className={styles.portrait} data-anim="portrait" data-framed={Boolean(cover && !photoFailed)}>
          <div className={styles.arch} onError={() => setPhotoFailed(true)}>
            {cover && !photoFailed && (
              <ResponsivePicture
                image={cover.image}
                alt={cover.alt}
                sizes="(min-width: 900px) min(32vw, 390px), min(54vw, 220px)"
                priority
                className={styles.photo}
                style={{ objectPosition: cover.focus }}
                data-anim="photo"
              />
            )}
          </div>
          {content.music?.dance ? (
            <DanceStage key={content.music.dance} dance={content.music.dance} className={styles.illustration}
              fallback={<ChibiCouple pose="stand" lean size="lg" />} />
          ) : (
            <ChibiStory kind="welcome" size="lg" className={styles.illustration} />
          )}
          <span className={styles.portraitDate} aria-hidden="true">{year} <span>✦</span> {date}.{month}</span>
        </div>
        <div className={styles.frame} data-anim="frame">
          {masthead}
          {names}
          <Divider className={styles.divider} />
          <DateBlock day={day} size="md" />
          {tagline}
          {quickLinks}
        </div>
      </div>
      <ScrollCue />
      {onReplay && <ReplayButton onClick={onReplay} />}
    </section>
  )
}

function ReplayButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.replay} onClick={onClick}>
      Xem lại thiệp mở
    </button>
  )
}

function ScrollCue() {
  return (
    <a href="#thong-tin" className={styles.cue} data-anim="cue">
      <span className={styles.cueLine} aria-hidden="true" />
      <span>Cuộn xuống</span>
    </a>
  )
}
