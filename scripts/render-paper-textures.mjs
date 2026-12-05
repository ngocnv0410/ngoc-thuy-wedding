/** Bake filtered paper once, rather than allocating large SVG surfaces on guests' phones. */
import sharp from 'sharp'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { frame, frameSoftSvg } from '../src/components/decor/marble.ts'

const root = new URL('../', import.meta.url)
const directory = new URL('src/assets/decor/', root)
await mkdir(directory, { recursive: true })
async function save(name, pipeline) {
  const path = new URL(name, directory)
  const data = await pipeline.toBuffer()
  const previous = await readFile(path).catch(error => { if (error.code !== 'ENOENT') throw error })
  if (!previous?.equals(data)) await writeFile(path, data)
}
for (const [seed, tone] of [[5, 'light'], [8, 'light'], [13, 'light'], [21, 'light'], [34, 'light'], [37, 'light'], [5, 'dark']]) {
  const svg = frameSoftSvg(frame(seed, 1700), seed, 1700, tone)
  await save(`paper-${seed}-${tone}.webp`, sharp(Buffer.from(svg)).resize(320, 544).webp({ quality: 80 }))
}
const grain = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`
await save('paper-grain.webp', sharp(Buffer.from(grain)).flatten({ background: '#fff' }).greyscale().webp({ quality: 65 }))
await save('opening-paper.webp', sharp(fileURLToPath(new URL('src/assets/opening/ivory-garden-gate.webp', root)))
  .extract({ left: 520, top: 420, width: 160, height: 320 }).resize(80, 160).blur(3)
  .webp({ quality: 75 }))
console.log('Paper: 7 small washes, grain tile and opening paper texture generated')
