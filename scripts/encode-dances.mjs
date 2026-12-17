// Repack BANG. BAD uses its original 60 fps renders via pack-bad-sprites.mjs.
// Run from the repository root with ffmpeg (libx264) installed.
import { encodeVideo } from './encode-video.mjs'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

async function encodeSheets(id) {
  const dir = 'public/dance/' + id + '/'
  const { width, height, fps, frameCount, columns, atlases, perAtlas } =
    JSON.parse(await readFile(dir + 'manifest.json', 'utf8'))

  async function* frames() {
    let frame = 0
    for (const name of atlases) {
      const sheet = await sharp(dir + name).flatten({ background: '#fff9ef' }).raw().toBuffer()
      const raw = { width, height, channels: 3 }
      const row = width * raw.channels
      for (let i = 0; i < perAtlas && frame < frameCount; i++, frame++) {
        const pixels = Buffer.alloc(row * height)
        const offset = (Math.floor(i / columns) * height * columns + i % columns) * row
        for (let y = 0; y < height; y++) {
          const start = offset + y * columns * row
          sheet.copy(pixels, y * row, start, start + row)
        }
        if (frame === 0) await sharp(pixels, { raw }).webp({ quality: 90 }).toFile(dir + 'poster.webp')
        yield pixels
      }
    }
    if (frame !== frameCount) throw new Error('Incomplete animation: ' + id)
  }

  await encodeVideo(dir, frames(), { width, height, fps, crf: 20 })
}

await encodeSheets('bang-bang-bang')
