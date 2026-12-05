import { readFileSync, statSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import type { SpriteClip } from './frames'
for (const [id, fps] of [['ateez-bad', 24], ['bang-bang-bang', 24]] as const) {
  describe(`${id} shipped atlas`, () => {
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
