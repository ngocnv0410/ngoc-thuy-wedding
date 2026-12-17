import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { encodeVideo } from './encode-video.mjs'

const [frames, output] = process.argv.slice(2)
if (!frames || !output) throw new Error('Usage: node scripts/pack-bad-sprites.mjs <rendered frames> <output directory>')

const clip = { fps: 30, duration: 27.4, frameCount: 822, width: 320, height: 240, columns: 4, perAtlas: 16, atlases: [] }
const { width, height, columns, perAtlas, frameCount } = clip
const directory = resolve(output)
await mkdir(directory, { recursive: true })
const source = i => sharp(join(frames, `bad-${String(i).padStart(4, '0')}.png`))

// Preserve every pose for H.264. The transparent fallback samples every
// other frame and has a separate download and decoded-memory budget.
async function* videoFrames() {
  for (let i = 0; i < frameCount * 2; i++) {
    const image = source(i).flatten({ background: '#fff9ef' })
    if (i === 0) await image.clone().webp({ quality: 90 }).toFile(join(directory, 'poster.webp'))
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
    if (info.width !== 416 || info.height !== 312 || info.channels !== 3) throw new Error('Unexpected BAD render size')
    yield data
  }
}

await encodeVideo(directory + '/', videoFrames(), { width: 416, height: 312, fps: 2 * clip.fps, crf: 21 })
const encoded = []
for (let start = 0; start < frameCount; start += perAtlas) {
  const count = Math.min(perAtlas, frameCount - start)
  const cells = await Promise.all(Array.from({ length: count }, async (_, index) => {
    const input = await source(2 * (start + index)).resize(width, height).png().toBuffer()
    return { input, left: index % columns * width, top: Math.floor(index / columns) * height }
  }))
  const atlas = await sharp({ create: {
    width: columns * width, height: Math.ceil(count / columns) * height, channels: 4, background: '#00000000',
  } }).composite(cells).webp({ quality: 68, alphaQuality: 80, effort: 5 }).toBuffer()
  const hash = createHash('sha256').update(atlas).digest('hex').slice(0, 12)
  clip.atlases.push(`couple-${start / perAtlas}-${hash}.webp`)
  encoded.push(atlas)
}

const manifest = JSON.stringify(clip) + '\n'
const bytes = Buffer.byteLength(manifest) + encoded.reduce((total, atlas) => total + atlas.length, 0)
const startup = Buffer.byteLength(manifest) + encoded[0].length + encoded[1].length
if (bytes > 8 * 1024 ** 2 || startup > 650 * 1024) {
  throw new Error(`BAD sprite budget exceeded (${bytes} bytes total, ${startup} bytes at startup)`)
}

await Promise.all(encoded.map((atlas, index) => writeFile(join(directory, clip.atlases[index]), atlas)))
await writeFile(join(directory, 'manifest.json'), manifest)
console.log(`BAD: ${frameCount} frames at ${clip.fps} fps, ${(bytes / 1024 ** 2).toFixed(2)} MiB total, ${Math.ceil(startup / 1024)} KiB at startup`)
