/** Cold-load and touch-scroll regression. No guestbook messages are sent. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.WEDDING_BASE || 'http://127.0.0.1:4174/'
const directory = process.env.REVIEW_DIR || 'output/mobile-performance'
await mkdir(directory, { recursive: true })
const report = []

for (const [name, engine] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await engine.launch(name === 'chromium' && process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  try {
    // Fresh contexts prevent cached scripts/images/sessionStorage from masking first-load problems.
    for (const mode of ['', '?music=bangbangbang']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('crash', () => errors.push('Page crashed'))
      await page.addInitScript(() => {
        window.mobileReview = { svgBlobs: 0, scrollWrites: 0 }
        const objectURL = URL.createObjectURL.bind(URL)
        URL.createObjectURL = blob => { if (blob.type === 'image/svg+xml') window.mobileReview.svgBlobs++; return objectURL(blob) }
        const scroll = window.scrollTo.bind(window)
        window.scrollTo = (...args) => { window.mobileReview.scrollWrites++; return scroll(...args) }
      })
      const started = Date.now()
      await page.goto(base + mode, { waitUntil: 'networkidle' })
      const openingCanvas = page.locator('[data-opening-atmosphere] canvas')
      const pixels = await openingCanvas.evaluate(canvas => canvas.width * canvas.height)
      assert(pixels <= 390 * 844, `${name}: opening canvas stays at CSS resolution on DPR 3`)
      assert.equal(await page.evaluate(() => window.mobileReview.svgBlobs), 0, 'no filtered paper SVG decoding at runtime')
      assert.equal(await page.locator('main canvas').count(), mode ? 1 : 0, 'paper backgrounds allocate no canvases')
      await page.screenshot({ path: `${directory}/${name}-${mode ? 'dance' : 'original'}-opening.png` })
      await page.getByRole('button', { name: 'Mở thiệp', exact: true }).click()
      await page.locator('#opening').waitFor({ state: 'detached', timeout: 15000 })
      const openingMs = Date.now() - started
      assert.notEqual(await page.evaluate(() => document.documentElement.style.overflow), 'hidden')
      if (mode) {
        await page.locator('[data-dance-2d][data-ready="true"]').waitFor()
        await page.waitForFunction(() => Number(document.querySelector('[data-dance-2d] canvas').dataset.frame) > 24)
      }
      // Use the actual menu navigation to cover native smooth scrolling and lazy scene motion.
      await page.getByRole('button', { name: 'Mục lục', exact: true }).click()
      await page.getByRole('link', { name: 'Địa điểm tổ chức' }).click()
      await page.waitForFunction(() => Math.abs(document.querySelector('#dia-diem').getBoundingClientRect().top) < 4)
      assert((await page.evaluate(() => window.mobileReview.scrollWrites)) < 10, 'touch navigation does not tween scrollTo on every frame')
      for (const id of ['thong-tin', 'album', 'mung-cuoi', 'bia']) {
        await page.locator(`#${id}`).evaluate(node => node.scrollIntoView({ behavior: 'instant' }))
        await page.waitForTimeout(400)
        assert.equal(await page.locator(`#${id}`).evaluate(node => getComputedStyle(node).visibility), 'visible')
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      const stats = await page.evaluate(() => ({ ...window.mobileReview, canvasPixels: [...document.querySelectorAll('canvas')].reduce((sum, canvas) => sum + canvas.width * canvas.height, 0) }))
      assert(stats.canvasPixels * 4 < 3 * 1024 ** 2, 'visible canvas backing stores remain under 3 MiB')
      assert.equal(stats.svgBlobs, 0)
      assert.deepEqual(errors, [])
      await page.screenshot({ path: `${directory}/${name}-${mode ? 'dance' : 'original'}-hero.png` })
      report.push({ engine: name, mode: mode || 'original', openingMs, ...stats })
      console.log(`${name} ${mode || 'original'}: cold opening, native chapter navigation, all chapters and low canvas memory OK`, stats)
      // Reopening/reloading must also leave scroll unlocked.
      await page.reload({ waitUntil: 'networkidle' })
      assert.equal(await page.locator('#opening').count(), 0)
      assert.notEqual(await page.evaluate(() => document.documentElement.style.overflow), 'hidden')
      assert.deepEqual(errors, [])
      await context.close()
    }
  } finally { await browser.close() }
}
await writeFile(`${directory}/results.json`, JSON.stringify(report, null, 2))
