import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeAtlas } from './atlas'

afterEach(() => vi.unstubAllGlobals())

describe('atlas decoder', () => {
  it('releases bitmap resources explicitly', async () => {
    const bitmap = { close: vi.fn() }
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap))
    const decoded = await decodeAtlas(new Blob())
    expect(decoded.source).toBe(bitmap)
    decoded.close()
    expect(bitmap.close).toHaveBeenCalledOnce()
  })

  it.each([undefined, vi.fn().mockRejectedValue(new Error('Unsupported decode'))])('falls back when bitmap decoding is unavailable (%s)', async (bitmapDecoder) => {
    const image = { src: '', decode: vi.fn().mockResolvedValue(undefined), removeAttribute: vi.fn() }
    const revoke = vi.fn()
    vi.stubGlobal('createImageBitmap', bitmapDecoder)
    vi.stubGlobal('Image', class { constructor() { return image } })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:atlas', revokeObjectURL: revoke })
    const decoded = await decodeAtlas(new Blob())
    expect(image.src).toBe('blob:atlas')
    expect(decoded.source).toBe(image)
    expect(revoke).not.toHaveBeenCalled()
    decoded.close()
    expect(image.removeAttribute).toHaveBeenCalledWith('src')
    expect(revoke).toHaveBeenCalledWith('blob:atlas')
  })

  it('releases blob URLs even when both decoders fail', async () => {
    const revoke = vi.fn()
    vi.stubGlobal('createImageBitmap', undefined)
    vi.stubGlobal('Image', class {
      src = ''
      decode() { return Promise.reject(new Error('Broken image')) }
      removeAttribute() {}
    })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:broken', revokeObjectURL: revoke })
    await expect(decodeAtlas(new Blob())).rejects.toThrow('Broken image')
    expect(revoke).toHaveBeenCalledWith('blob:broken')
  })
})
