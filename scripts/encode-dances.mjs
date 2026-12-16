// Repack the two existing transparent animations for the native mobile video decoder.
// Run from the repository root with ffmpeg (libx264) installed.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import sharp from 'sharp'

for (const id of ['bang-bang-bang', 'ateez-bad']) {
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

  const encoder = spawn('ffmpeg', [
    '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgb24',
    '-video_size', width + 'x' + height, '-framerate', String(fps), '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '20',
    '-g', String(fps * 2), '-movflags', '+faststart', dir + 'dance.mp4',
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  const [[code]] = await Promise.all([once(encoder, 'close'), pipeline(frames(), encoder.stdin)])
  if (code !== 0) throw new Error('Could not encode ' + id)
}
