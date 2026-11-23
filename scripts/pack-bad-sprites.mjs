import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

const [frames, output] = process.argv.slice(2)
if (!frames || !output) throw new Error('Usage: node scripts/pack-bad-sprites.mjs <rendered frames> <output directory>')

const clip = { fps: 24, duration: 27.4, frameCount: 658, width: 352, height: 264, columns: 4, perAtlas: 16, atlases: [] }
const { width, height, columns, perAtlas, frameCount } = clip
const encoded = []
for (let start = 0; start < frameCount; start += perAtlas) {
  const count = Math.min(perAtlas, frameCount - start)
  const cells = await Promise.all(Array.from({ length: count }, async (_, index) => {
    const frame = String(start + index).padStart(4, '0')
    const input = await sharp(join(frames, `bad-${frame}.png`)).resize(width, height).png().toBuffer()
    return { input, left: index % columns * width, top: Math.floor(index / columns) * height }
  }))
  const atlas = await sharp({ create: {
    width: columns * width, height: Math.ceil(count / columns) * height, channels: 4, background: '#00000000',
  } }).composite(cells).webp({ quality: 75, alphaQuality: 85, effort: 5 }).toBuffer()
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

const directory = resolve(output)
await mkdir(directory, { recursive: true })
await Promise.all(encoded.map((atlas, index) => writeFile(join(directory, clip.atlases[index]), atlas)))
await writeFile(join(directory, 'manifest.json'), manifest)
console.log(`BAD: ${frameCount} frames at ${clip.fps} fps, ${(bytes / 1024 ** 2).toFixed(2)} MiB total, ${Math.ceil(startup / 1024)} KiB at startup`)
