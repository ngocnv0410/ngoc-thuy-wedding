export interface DecodedAtlas {
  source: CanvasImageSource
  close: () => void
}

/** Prefer explicitly releasable bitmaps; older Safari can still decode via <img>. */
export async function decodeAtlas(blob: Blob): Promise<DecodedAtlas> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return { source: bitmap, close: () => bitmap.close() }
    } catch { /* Fall back to the browser's image decoder. */ }
  }
  const url = URL.createObjectURL(blob)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
    return { source: image, close: () => { image.removeAttribute('src'); URL.revokeObjectURL(url) } }
  } catch (error) {
    image.removeAttribute('src')
    URL.revokeObjectURL(url)
    throw error
  }
}
