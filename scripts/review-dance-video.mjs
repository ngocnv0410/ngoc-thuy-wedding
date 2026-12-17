/** Playwright checks for the primary playback path. Run against a production preview. */
import assert from 'node:assert/strict'
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.WEDDING_BASE || 'http://127.0.0.1:4174/'
const screen = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
const modes = [['bangbangbang', 'bang-bang-bang'], ['bad', 'ateez-bad']]

for (const [name, engine] of [['webkit', webkit], ['chromium', chromium]]) {
  if (process.env.REVIEW_ENGINE && name !== process.env.REVIEW_ENGINE) continue
  const browser = await engine.launch(name === 'chromium' && process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  try {
    const errors = []
    for (const [mode, dance] of modes) {
      const page = await browser.newPage(screen)
      page.on('pageerror', error => errors.push(error.message))
      const requests = []
      page.on('request', request => {
        if (request.url().includes('/dance/')) requests.push(new URL(request.url()).pathname)
      })
      await page.addInitScript(() => sessionStorage.setItem('thiep-da-mo', '1'))
      await page.route(url => url.pathname.endsWith('/dance/' + dance + '/dance.mp4'), async route => {
        await new Promise(resolve => setTimeout(resolve, 1200))
        await route.continue().catch(() => {})
      })
      await page.goto(base + '?music=' + mode, { waitUntil: 'networkidle' })
      const stage = page.locator('[data-dance-player="' + dance + '"]')
      const clip = stage.locator('video')
      await stage.locator('img').waitFor()
      assert(requests.length && requests.every(url => url.endsWith('/' + dance + '/poster.webp')))
      assert(await stage.locator('img').evaluate(image => image.naturalWidth > 0))
      const box = await stage.boundingBox()
      assert(box.width >= 320 && Math.abs(box.x + box.width / 2 - 195) < 2, 'large centered stage')
      await stage.locator('button').click()
      await stage.getByText('Đang tải…').waitFor()
      assert(await stage.locator('img').isVisible(), 'poster covers initial buffering')
      await page.getByRole('button', { name: 'Mở trình phát nhạc' }).click()
      await page.getByRole('button', { name: 'Đóng trình phát nhạc' }).click()
      const audio = page.locator('audio')
      const aligned = () => {
        const a = document.querySelector('audio')
        const v = document.querySelector('[data-dance-player] video')
        return v && v.currentTime > 0.3 && !v.paused && !v.seeking && Math.abs(a.currentTime - v.currentTime) < 0.18
      }
      await page.waitForFunction(aligned)
      assert(await clip.evaluate(v => v.muted && v.playsInline && v.videoWidth > 0))
      await page.waitForFunction(() => document.querySelector('audio').currentTime > 26, null, { timeout: 38000 })
      const quality = await clip.evaluate(v => {
        const q = v.getVideoPlaybackQuality()
        return { total: q.totalVideoFrames, dropped: q.droppedVideoFrames, drift: Math.abs(v.currentTime - document.querySelector('audio').currentTime) }
      })
      console.log(name, mode, quality)
      assert(quality.total > (mode === 'bad' ? 1200 : 400) && quality.dropped < quality.total * 0.1)
      assert(quality.drift < 0.18)
      await page.waitForFunction(() => document.querySelector('audio').currentTime < 2)
      await page.waitForFunction(aligned)
      await audio.evaluate(a => { a.pause(); a.currentTime = 12 })
      await page.waitForFunction(() => {
        const v = document.querySelector('[data-dance-player] video')
        return v.paused && !v.seeking && Math.abs(v.currentTime - 12) < 0.05
      })
      await stage.locator('button').click()
      await page.waitForFunction(aligned)
      await page.locator('#dia-diem').evaluate(node => node.scrollIntoView({ behavior: 'instant' }))
      await page.waitForFunction(() => document.querySelector('[data-dance-player] video').paused)
      const before = await audio.evaluate(a => a.currentTime)
      await page.waitForFunction(t => document.querySelector('audio').currentTime > t + 0.6, before)
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await page.waitForFunction(aligned)
      assert.equal(requests.filter(url => url.endsWith('/dance.mp4')).length, 1, 'no repeated range requests after seeks')
      assert(requests.every(url => url.includes('/' + dance + '/') && /\/(poster.webp|dance.mp4)$/.test(url)))
      console.log(name, mode, 'delayed start, loop, native seek, scroll and resume OK')
      await page.close()
    }

    const page = await browser.newPage({ ...screen, reducedMotion: 'reduce' })
    page.on('pageerror', error => errors.push(error.message))
    const animations = []
    page.on('request', request => {
      if (request.url().includes('/dance/') && !new URL(request.url()).pathname.endsWith('/poster.webp')) animations.push(request.url())
    })
    await page.goto(base + '?music=bad')
    await page.getByRole('button', { name: 'Mở thiệp', exact: true }).click()
    await page.getByRole('button', { name: 'Tắt nhạc nền', exact: true }).waitFor()
    await page.waitForTimeout(800)
    assert.deepEqual(animations, [])
    assert.deepEqual(errors, [])
    console.log(name, 'reduced motion loads only the poster')
    await page.close()
  } finally { await browser.close() }
}
