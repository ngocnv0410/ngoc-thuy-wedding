import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { imagetools } from 'vite-imagetools'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { escapeHtml, share, shareImageVersion, shareMetaTags } from './scripts/share.ts'

/**
 * Chèn tiêu đề và thẻ chia sẻ (Open Graph) vào index.html từ wedding.ts — một nguồn dữ liệu.
 * URL tuyệt đối của ảnh OG: SITE_URL (tên miền chính thức / GitHub Pages) hoặc CF_PAGES_URL (Cloudflare Pages).
 */
function shareMeta(): Plugin {
  return {
    name: 'share-meta',
    transformIndexHtml(html) {
      return html
        .replace('%SHARE_TITLE%', escapeHtml(share.title))
        .replace('<!-- share-meta -->', shareMetaTags(
          process.env.SITE_URL ?? process.env.CF_PAGES_URL,
          shareImageVersion(readFileSync(new URL('./public/og.jpg', import.meta.url))),
        ))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Poster and video keep stable file names in public/. Refresh them together
  // on returning phones only when the selected dance changes.
  define: {
    __DANCE_VERSIONS__: JSON.stringify(Object.fromEntries(['ateez-bad', 'bang-bang-bang'].map(id => {
      const dir = new URL(`./public/dance/${id}/`, import.meta.url)
      const hash = createHash('sha256')
      for (const name of ['poster.webp', 'dance.mp4']) hash.update(readFileSync(new URL(name, dir)))
      return [id, hash.digest('hex').slice(0, 12)]
    }))),
  },
  // GitHub Pages phục vụ site dưới /<tên-repo>/: workflow deploy đặt BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    // Ảnh gốc trong src/assets/photos được xử lý lúc build thành AVIF/WebP/JPEG + srcset.
    // Directive cụ thể (kích thước, format) khai báo ngay tại câu import, ví dụ:
    //   import cover from './cover.jpg?w=640;1080;1600&format=avif;webp;jpg&as=picture'
    imagetools({ removeMetadata: true }),
    shareMeta(),
  ],
  // Thư viện chỉ được import động (chunk motion, chunk 3D): khai báo trước để dev server không
  // phải tối ưu lại giữa chừng (lỗi 504 "Outdated Optimize Dep" ở lần tải đầu).
  optimizeDeps: {
    include: ['gsap', 'gsap/ScrollTrigger', 'gsap/SplitText', 'gsap/DrawSVGPlugin', 'lenis', 'three', '@react-three/fiber', 'firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/app-check'],
  },
})
