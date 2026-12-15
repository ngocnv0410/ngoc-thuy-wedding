import ceremony from '../assets/photos/DSC_0743.webp?w=480;800;1280&format=avif;webp&as=picture'
import welcome from '../assets/photos/DSC_0846.webp?w=480;800;1280&format=avif;webp&as=picture'
import thanks from '../assets/photos/DSC_0814.webp?w=360;720;1280;2048&format=avif;webp&as=picture'
import type { HeadingPhotoContent, HeadingPhotoSection } from './types'

export const headingPhotos: Record<HeadingPhotoSection, HeadingPhotoContent> = {
  'thong-tin': { image: ceremony, alt: 'Ngọc nhìn Thủy, hai bạn nắm tay nhau trong tà áo dài đỏ', focus: '50% 16%', style: 'double' },
  'dia-diem': { image: welcome, alt: 'Ngọc và Thủy đứng hai bên phông “Nhà có hỷ”, Thủy đưa tay mời khách', focus: '50% 13%', style: 'soft' },
  'mung-cuoi': { image: thanks, alt: 'Ngọc và Thủy nắm tay nhau, mỉm cười bên hoa hồng đỏ', focus: '50% 10%', style: 'letter' },
}
