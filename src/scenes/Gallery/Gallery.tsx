import { useEffect, useMemo, useRef } from 'react'
import { ChibiStory } from '../../components/chibi/ChibiStory'
import { SectionTitle } from '../../components/SectionTitle'
import { HeadingCharacter } from '../../components/HeadingCharacter'
import { Stationery } from '../../components/decor/Stationery'
import { PendingNote } from '../../components/PendingNote'
import { SceneShell } from '../../components/SceneShell'
import type { Photo, WeddingContent } from '../../content/types'
import { useSceneMotion } from '../../motion/useMotion'
import styles from './Gallery.module.css'
import { PhotoAlbum } from './PhotoAlbum'
import { VideoBlock } from './VideoBlock'

/** One continuous photo album; source groups do not create visible chapters. */
export function Gallery({ content }: { content: WeddingContent }) {
  const { gallery, video } = content
  const ref = useRef<HTMLElement>(null)
  useSceneMotion(ref, 'gallery')
  useEffect(() => {
    // The browser can try to resolve the album link before React mounts the section.
    if (window.location.hash === '#album' && !ref.current?.closest('[inert]')) {
      ref.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    }
  }, [])
  const photos = useMemo(
    () => gallery.flatMap((group) => group.items.filter((item): item is Photo => item.role !== 'quote')),
    [gallery],
  )

  return (
    <SceneShell ref={ref} id="album" light="golden" labelledBy="gallery-title" className={styles.scene}>
      <Stationery seed={21} decoration="compact" />
      <header className={styles.header}>
        <SectionTitle id="gallery-title">Khoảnh khắc chung đôi</SectionTitle>
        <HeadingCharacter><ChibiStory kind="album" /></HeadingCharacter>
      </header>
      {photos.length === 0 && !video && <PendingNote>ảnh cưới và video.</PendingNote>}
      {photos.length > 0 && (
        <div className={styles.album} data-anim="album">
          {gallery.some((group) => group.sample) && <p className={`sample-note ${styles.sampleNote}`}>Ảnh minh họa mẫu</p>}
          <PhotoAlbum photos={photos} />
        </div>
      )}
      {video && <VideoBlock video={video} />}
    </SceneShell>
  )
}
