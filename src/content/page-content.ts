// Browser-only image imports stay separate from wedding.ts, which Node reads at build time.
import { wedding as savedWedding } from './wedding'
import medallion from '../assets/photos/DSC_1414.webp?w=360;540;800&format=avif;webp&as=picture'
import portrait from '../assets/photos/DSC_1040.webp?w=320;640;1000&format=avif;webp&as=picture'
import engagement from '../assets/photos/DSC_0799.webp?w=360;720;1080&format=avif;webp&as=picture'
import weddingDay from '../assets/photos/DSC_1538.webp?w=360;720;1080&format=avif;webp&as=picture'
import { headingPhotos } from './heading-photos'
import { gallery } from './gallery'
import type { WeddingContent } from './types'

export const wedding: WeddingContent = {
  ...savedWedding,
  openingPhoto: savedWedding.openingPhoto ?? {
    image: medallion,
    alt: 'Ngọc và Thủy tựa sát bên nhau trong nắng chiều',
    focus: '50% 10%',
  },
  cover: savedWedding.cover ?? {
    image: portrait,
    alt: 'Ngọc và Thủy mỉm cười bên bậc thềm giữa vườn xanh',
    focus: '50% 38%',
  },
  headingPhotos: savedWedding.headingPhotos ?? headingPhotos,
  ceremonyPhotos: {
    'an-hoi': { image: engagement, alt: 'Ngọc và Thủy mặc áo dài đỏ, nắm tay nhau bên hoa hồng', focus: '50% 100%' },
    'don-dau': { image: weddingDay, alt: 'Ngọc dắt tay Thủy trong váy cưới trắng giữa hai hàng cây', focus: '50% 100%' },
  },
  gallery: savedWedding.gallery.length ? savedWedding.gallery : gallery,
}
