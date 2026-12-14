/** Optional browser review: fullscreen opening, responsive characters and navigation. No guestbook writes. */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

let chromium
try { ({ chromium } = await import('playwright')) } catch {
  if (!process.env.CODEX_NODE_MODULES) throw new Error('Install Playwright or set CODEX_NODE_MODULES to a runtime containing it.')
  ;({ chromium } = createRequire(resolve(process.env.CODEX_NODE_MODULES, 'package.json'))('playwright'))
}
const base = process.env.WEDDING_BASE || 'http://localhost:4179/'
const directory = process.env.REVIEW_DIR || 'output/ivory-opening'
await mkdir(directory, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: process.env.CHROMIUM_NO_SANDBOX === '1' ? ['--no-sandbox'] : [] })
const overlap = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
try {
  const viewports = process.env.REVIEW_VIEWPORTS ? JSON.parse(process.env.REVIEW_VIEWPORTS) : [[320, 568], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [568, 320]]
  for (const [width, height] of viewports) {
    const page = await browser.newPage({ viewport: { width, height } })
    const errors = []; page.on('pageerror', error => errors.push(error.message))
    await page.goto(base, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1700)
    const opening = page.locator('#opening')
    assert.equal(await opening.getAttribute('data-mode'), '2d')
    const bounds = await opening.boundingBox()
    assert.deepEqual(bounds, { x: 0, y: 0, width, height }, 'opening fills viewport')
    await page.locator('[data-door] > div').first().evaluate(async element => {
      const style = getComputedStyle(element)
      const corners = [...element.querySelectorAll('[data-gate-corner]')]
      if (corners.length !== 4) throw new Error('Each gate keeps all four artwork corners')
      for (const corner of corners) {
        const paint = getComputedStyle(corner)
        const img = new Image(); img.src = paint.backgroundImage.slice(5, -2); await img.decode()
        const [width, height] = paint.backgroundSize.split(' ').map(parseFloat)
        if (Math.abs(width / img.naturalWidth - height / img.naturalHeight) > .0001) throw new Error('Floral artwork is distorted')
        const bounds = corner.getBoundingClientRect(), gate = element.getBoundingClientRect()
        if (bounds.left < gate.left - 1 || bounds.right > gate.right + 1 || bounds.top < gate.top - 1 || bounds.bottom > gate.bottom + 1) throw new Error('Floral corner is clipped')
        if (Number(style.getPropertyValue('--opening-art-width')) !== img.naturalWidth || Number(style.getPropertyValue('--opening-art-height')) !== img.naturalHeight) throw new Error('Artwork dimensions do not match selected orientation')
      }
      const frame = element.querySelector('svg').getBoundingClientRect()
      if (frame.left < 0 || frame.top < 0 || frame.right > innerWidth || frame.bottom > innerHeight) throw new Error('Gold frame is clipped')
    })
    const names = await opening.locator('[data-anim=greeting]').boundingBox()
    const seal = await opening.locator('[data-anim=seal]').boundingBox()
    const monogram = await opening.locator('[data-half=left]').boundingBox()
    const portrait = opening.locator('[data-anim=medallion] img')
    await portrait.evaluate(img => img.decode())
    assert((await portrait.getAttribute('alt'))?.length, 'opening portrait has alt text')
    const cta = await page.getByRole('button', { name: 'Mở thiệp', exact: true }).boundingBox()
    assert(names.y + names.height < seal.y, `${width}: names clear seal`)
    assert(monogram.y + monogram.height < cta.y, `${width}: seal clears CTA`)
    for (const host of await opening.locator('[data-chibi]').all()) {
      const actor = await host.boundingBox()
      assert(actor.x >= 0 && actor.x + actor.width <= width && actor.y >= 0 && actor.y + actor.height <= height, `${width}: character fits viewport`)
      assert(!overlap(actor, cta), `${width}: character clears CTA`)
    }
    assert.equal(await opening.locator('details, input[type=radio]').count(), 0)
    await page.screenshot({ path: `${directory}/review-${width}.png` })
    await page.getByRole('button', { name: 'Mở thiệp', exact: true }).click()
    await opening.waitFor({ state: 'detached', timeout: 12000 })
    const cover = page.locator('#bia [data-anim=portrait] img[data-anim=photo]')
    await cover.evaluate(img => img.decode())
    assert((await cover.getAttribute('alt'))?.length, 'cover portrait has alt text')
    assert.notEqual(await page.evaluate(() => document.documentElement.style.overflow), 'hidden')
    for (const scene of await page.locator('main > section').all()) {
      const box = await scene.boundingBox()
      assert(box.height >= height - 1 && Math.abs(box.width - width) < 1, `${width}: every scene fills at least the viewport`)
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await page.getByRole('button', { name: 'Mở trình phát nhạc', exact: true }).click()
    const player = page.getByRole('region', { name: 'Trình phát nhạc nền' })
    await player.waitFor({ state: 'visible' })
    assert.equal(await player.locator('input[type=radio]').count(), 0)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Xem lại thiệp mở' }).click()
    await opening.waitFor()
    assert.equal(await page.locator('[data-opening-atmosphere]').getAttribute('data-phase'), 'idle')
    await page.keyboard.press('Escape'); await opening.waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
    console.log(`${width}×${height}: fullscreen, character bounds, no mode selector, open/replay/Escape, audio player, no overflow/errors`)
    await page.close()
  }
  const key = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await key.goto(base, { waitUntil: 'networkidle' }); await key.waitForTimeout(1700)
  await key.getByRole('button', { name: 'Mở kèm nhạc' }).focus()
  await key.keyboard.press('Tab')
  assert.equal(await key.getByRole('button', { name: 'Bỏ qua phần mở đầu' }).evaluate(element => element === document.activeElement), true)
  await key.keyboard.press('Shift+Tab')
  assert.equal(await key.getByRole('button', { name: 'Mở kèm nhạc' }).evaluate(element => element === document.activeElement), true)
  await key.keyboard.press('Escape'); await key.locator('#opening').waitFor({ state: 'detached' }); await key.close()
  const reduced = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await reduced.goto(base, { waitUntil: 'networkidle' })
  assert.equal(await reduced.locator('[data-opening-atmosphere]').evaluate(element => getComputedStyle(element).display), 'none')
  await reduced.getByRole('button', { name: 'Mở thiệp', exact: true }).click()
  await reduced.locator('#opening').waitFor({ state: 'detached', timeout: 1800 }); await reduced.close()
  const skip = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await skip.goto(base, { waitUntil: 'networkidle' })
  await skip.getByRole('button', { name: 'Mở thiệp', exact: true }).click(); await skip.waitForTimeout(750)
  await skip.getByRole('button', { name: 'Bỏ qua phần mở đầu' }).click()
  await skip.locator('#opening').waitFor({ state: 'detached', timeout: 1800 }); await skip.close()
  console.log('Keyboard focus trap, reduced motion and skip during animation passed')
} finally { await browser.close() }
