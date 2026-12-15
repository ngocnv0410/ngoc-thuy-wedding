import { DUR, type MotionConditions, growDrapes, gsap, washIn } from '../../lib/gsap'
import { animateSceneHeading } from '../../lib/sceneHeading'

export function galleryMotion(_conditions: MotionConditions, root: HTMLElement) {
  animateSceneHeading(root)
  washIn(root, root)
  growDrapes(root, root)
  const album = root.querySelector('[data-anim="album"]')
  if (album) {
    gsap.from(album, {
      autoAlpha: 0,
      duration: DUR.md,
      ease: 'sine.out',
      scrollTrigger: { trigger: album, start: 'top 95%', once: true },
    })
  }
}
