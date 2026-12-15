import type { Photo } from '../../content/types'
import { lockScroll } from '../../motion/useMotion'

/**
 * Lightbox album (PhotoSwipe 5) — thư viện và CSS chỉ tải khi khách bấm vào ảnh đầu tiên.
 * Khi đóng, đưa tiêu điểm về ảnh đang xem trong album.
 */
export async function openLightbox(photos: Photo[], index: number, onChange: (index: number) => void, onClose: () => void) {
  const [{ default: PhotoSwipe }] = await Promise.all([
    import('photoswipe'),
    import('photoswipe/style.css'),
    import('./lightbox.css'),
  ])
  // Ignore a second tap while the same viewer was downloading.
  if (document.querySelector('.pswp')) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const pswp = new PhotoSwipe({
    dataSource: photos.map((photo) => ({
      src: photo.image.img.src,
      width: photo.image.img.w,
      height: photo.image.img.h,
      // Ưu tiên WebP (AVIF chưa được mọi webview hỗ trợ trong <img srcset>).
      srcset: photo.image.sources.webp ?? photo.image.sources.jpeg ?? photo.image.sources.jpg,
      alt: photo.alt,
    })),
    index,
    showHideAnimationType: reduced ? 'none' : 'fade',
    returnFocus: false,
    bgOpacity: 0.96,
    closeTitle: 'Đóng (Esc)',
    zoomTitle: 'Phóng to',
    arrowPrevTitle: 'Ảnh trước',
    arrowNextTitle: 'Ảnh sau',
    errorMsg: 'Không tải được ảnh này',
    indexIndicatorSep: ' / ',
  })

  pswp.on('change', () => onChange(pswp.currIndex))
  pswp.on('destroy', () => {
    lockScroll(false)
    onClose()
  })
  if (pswp.init()) lockScroll(true)
}
