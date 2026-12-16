import { readFileSync, statSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import type { SpriteClip } from './frames'
for (const [id, fps] of [['ateez-bad', 24], ['bang-bang-bang', 24]] as const) {
  describe(`${id} dance assets`, () => {
    it('ships a small poster and a streamable silent H.264 clip', () => {
      const dir = `public/dance/${id}/`
      const poster = readFileSync(dir + 'poster.webp')
      expect(poster.toString('ascii', 8, 12)).toBe('WEBP')
      expect(poster.length).toBeLessThan(16 * 1024)
      const movie = readFileSync(dir + 'dance.mp4')
      expect(movie.length).toBeLessThan(2 * 1024 ** 2)
      const metadata = movie.indexOf('moov')
      const frames = movie.indexOf('mdat')
      expect(metadata).toBeGreaterThan(0)
      expect(metadata).toBeLessThan(frames)
      const header = movie.subarray(metadata, frames)
      expect(header.includes('avc1')).toBe(true)
      expect(header.includes('soun')).toBe(false)
    })

    it('contains every referenced frame with no missing atlas', () => {
      const dir = `public/dance/${id}/`
      const manifest = readFileSync(dir + 'manifest.json')
      const clip: SpriteClip = JSON.parse(manifest.toString('utf8'))
      expect(clip.fps).toBe(fps)
      expect(clip.frameCount).toBe(Math.ceil(clip.duration * clip.fps))
      expect('atlases' in clip).toBe(true)
      const layers = 'atlases' in clip ? [clip.atlases] : [clip.actors.bride, clip.actors.groom]
      for (const layer of layers) {
        expect(layer.length).toBe(Math.ceil(clip.frameCount / clip.perAtlas))
        for (const name of layer) expect(statSync(dir + name).size, name).toBeGreaterThan(0)
      }
      if ('atlases' in clip) {
        // Two resident sheets plus a single in-flight decode stay below 18 MiB.
        expect(clip.width * clip.height * clip.perAtlas * 4 * 3).toBeLessThan(18 * 1024 ** 2)
        const sizes = clip.atlases.map(name => statSync(dir + name).size)
        expect(sizes.reduce((sum, bytes) => sum + bytes, manifest.length)).toBeLessThanOrEqual(8 * 1024 ** 2)
        expect(manifest.length + sizes[0] + sizes[1]).toBeLessThanOrEqual(650 * 1024)
      }
    })
  })
}
