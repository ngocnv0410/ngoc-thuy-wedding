/** Optional Playwright regression: mobile WebKit/Chromium, native music, slow/failing atlases. */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.WEDDING_BASE || 'http://127.0.0.1:5173/'
const directory = process.env.REVIEW_DIR || 'output/dance-playback'
await mkdir(directory, { recursive: true })

for (const [name, engine] of [['webkit', webkit], ['chromium', chromium]].filter(([name]) => !process.env.REVIEW_ENGINE || process.env.REVIEW_ENGINE === name)) {
  const browser = await engine.launch(name === 'chromium' && process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  try {
    await reviewFallback(browser, name, 'bad', 'ateez-bad')
    await reviewFallback(browser, name, 'bangbangbang', 'bang-bang-bang')
  } finally { await browser.close() }
}

async function reviewFallback(browser, engine, mode, dance) {
  const name = engine + '-' + mode
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    sessionStorage.setItem('thiep-da-mo', '1')
    window.danceReview = { live: 0, peak: 0, fallbackFlashes: 0, frames: [], decodeMs: [], sampleTimes: [] }
    if (window.createImageBitmap) {
      const decode = window.createImageBitmap.bind(window)
      window.createImageBitmap = async (...args) => {
        const start = performance.now()
        const image = await decode(...args)
        const stats = window.danceReview
        stats.decodeMs.push(performance.now() - start)
        stats.live++; stats.peak = Math.max(stats.peak, stats.live)
        const close = image.close.bind(image)
        let closed = false
        image.close = () => { if (!closed) { closed = true; stats.live-- }; close() }
        return image
      }
    }
  })
  // A rejected video must still support the existing mobile WebP renderer.
  await page.route(url => url.pathname.endsWith('/dance/' + dance + '/dance.mp4'), route => route.abort('failed'))
  // First lookahead fails once, then takes longer than a sheet's duration to load.
  let attempts = 0
  await page.route('**/dance/' + dance + '/couple-1-*.webp', async route => {
    attempts++
    if (attempts === 1) return route.abort('failed')
    if (attempts === 2) await new Promise(resolve => setTimeout(resolve, 1400))
    await route.continue().catch(() => {})
  })
  await page.goto(`${base}?music=${mode}`, { waitUntil: 'networkidle' })
  const stage = page.locator(`[data-dance-2d="${dance}"]`)
  const manifest = page.waitForResponse('**/dance/' + dance + '/manifest.json')
  await page.getByRole('button', { name: 'Mở trình phát nhạc' }).click()
  await page.getByRole('button', { name: 'Bật nhạc nền', exact: true }).click()
  await page.getByRole('button', { name: 'Đóng trình phát nhạc' }).click()
  await page.locator('[data-dance-2d][data-ready="true"] canvas').waitFor()
  const { fps, frameCount } = await (await manifest).json()
  await stage.evaluate(stage => {
    new MutationObserver(records => {
      for (const record of records) if (record.attributeName === 'data-ready' && record.oldValue === 'true' && stage.dataset.ready !== 'true') window.danceReview.fallbackFlashes++
    }).observe(stage, { attributes: true, attributeOldValue: true, attributeFilter: ['data-ready'] })
    const sample = () => {
      window.danceReview.frames.push(Number(stage.querySelector('canvas').dataset.frame))
      window.danceReview.sampleTimes.push(performance.now())
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 1)
  await page.waitForFunction(({ fps, frameCount }) => {
    const frames = window.danceReview.frames
    return frames.some(frame => frame >= frameCount - 2 * fps) && frames.slice(-60).some(frame => frame < 2 * fps)
  }, { fps, frameCount }, { timeout: 45000 })
  let stats = await page.evaluate(() => window.danceReview)
  console.log(`${name}: diagnostics`, { unique: new Set(stats.frames).size, samples: stats.frames.length, sampleFps: stats.frames.length / ((stats.sampleTimes.at(-1) - stats.sampleTimes[0]) / 1000), decodeCount: stats.decodeMs.length, maxDecodeMs: Math.max(...stats.decodeMs), live: stats.live, peak: stats.peak })
  assert(attempts >= 2, `${name}: retries a failed sheet`)
  assert.equal(stats.fallbackFlashes, 0, `${name}: no standing-image flashes through errors or loop`)
  // Headless Windows WebKit may supply fewer callbacks than the requested frame rate.
  // Require progress on most available display frames, allowing the injected stall.
  const elapsed = (stats.sampleTimes.at(-1) - stats.sampleTimes[0]) / 1000
  const available = Math.min(stats.frames.length, elapsed * fps)
  assert(new Set(stats.frames).size > available * 0.7, `${name}: dance progresses on available display frames`)
  assert(stats.peak <= 3, `${name}: at most two resident sheets plus one decode`)
  await page.screenshot({ path: `${directory}/${name}-mobile.png` })

  // Native paused seeks repaint; seeking to an unloaded sheet keeps the old image.
  const seekSeconds = 12
  await page.locator('audio').evaluate((audio, time) => { audio.pause(); audio.currentTime = time }, seekSeconds)
  const waitForSeek = () => page.waitForFunction(
    expected => Number(document.querySelector('[data-dance-2d] canvas').dataset.frame) === expected,
    Math.floor(seekSeconds * fps),
  )
  await waitForSeek()
  const frame = await stage.locator('canvas').getAttribute('data-frame')
  await page.waitForTimeout(300)
  assert.equal(await stage.locator('canvas').getAttribute('data-frame'), frame)
  await page.locator('#dia-diem').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.danceReview.live), 0, `${name}: releases offscreen bitmaps`)
  await stage.scrollIntoViewIfNeeded()
  await waitForSeek()
  await page.locator('#dia-diem').scrollIntoViewIfNeeded()
  assert.equal(await page.locator('a[href="https://maps.app.goo.gl/Rms87fGGRFKDABsU7"]').count(), 1)
  stats = await page.evaluate(() => window.danceReview)
  assert.equal(stats.fallbackFlashes, 0)
  assert.deepEqual(errors, [])
  console.log(`${name}: full native-audio loop, delayed/failed sheet, paused seek, offscreen release and Maps OK (${new Set(stats.frames).size} frames, peak ${stats.peak} bitmaps)`)

  // Image fallback also works if ImageBitmap is unavailable/rejects on Safari.
  await page.addInitScript(() => { window.createImageBitmap = undefined })
  await page.goto(`${base}?music=${mode}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Bật nhạc nền', exact: true }).click()
  await page.locator('[data-dance-2d][data-ready="true"] canvas').waitFor()
  await page.waitForFunction(fps => Number(document.querySelector('[data-dance-2d] canvas').dataset.frame) > 2 * fps, fps)
  assert.deepEqual(errors, [])
  console.log(`${name}: image decoder fallback playback OK`)
  await page.close()
}
