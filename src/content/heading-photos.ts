import ceremony from '../assets/photos/DSC_0631.webp?w=480;800;1280&format=avif;webp&as=picture'
import pavilion from '../assets/photos/DSC_1359.webp?w=480;800;1280&format=avif;webp&as=picture'
import letters from '../assets/photos/DSC_1894.webp?w=480;800;1280&format=avif;webp&as=picture'
import type { HeadingPhotoContent, HeadingPhotoSection } from './types'

export const headingPhotos: Record<HeadingPhotoSection, HeadingPhotoContent> = {
  'thong-tin': { image: ceremony, alt: 'Ngọc nắm tay Thủy bên hai bình hoa trên nền rèm trắng', focus: '50% 21%', style: 'double' },
  'dia-diem': { image: pavilion, alt: 'Ngọc và Thủy bên mái vòm đá trong vườn ngập nắng', focus: '50% 52%', style: 'soft' },
  'mung-cuoi': { image: letters, alt: 'Ngọc và Thủy nắm tay nhau, cùng giơ thiệp bên đài phun nước', focus: '50% 38%', style: 'letter' },
}
