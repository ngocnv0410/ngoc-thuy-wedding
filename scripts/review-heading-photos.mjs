/** Optional Playwright review. Production preview at 4178; dev fixtures at 5173. No guestbook writes. */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
const directory = process.env.REVIEW_DIR || 'output/heading-photos'
const base = process.env.WEDDING_BASE || 'http://localhost:4178/'
const devBase = process.env.WEDDING_DEV_BASE || 'http://localhost:5173/'

async function reviewAlbum(page, album, sources, width) {
 const main = album.locator('[data-slot="0"]')
 const thumbs = album.locator('button[data-photo-index]')
 async function check(index) {
  await album.locator(`[data-photo-index="${index}"][aria-current="true"]`).waitFor()
  assert.equal(await album.locator('[data-photo-index][aria-current="true"]').count(), 1)
  assert.equal(await main.locator('img').evaluate(async img => { await img.decode(); return img.src }), sources[index])
 }
 await check(0)
 await album.getByRole('button', { name: 'Ảnh sau', exact: true }).click()
 await check(1)
 await album.getByRole('button', { name: 'Ảnh trước', exact: true }).click()
 await check(0)
 if (width >= 768) {
  await album.locator('[data-slot="1"]').click()
  await check(1)
  await album.locator('[data-slot="-1"]').click()
  await check(0)
 }
 await thumbs.nth(2).click()
 await check(2)
 for (const [key, index] of [['ArrowRight', 3], ['ArrowLeft', 2], ['End', 23], ['Home', 0]]) {
  await main.press(key)
  await check(index)
 }
 for (const opener of [thumbs.first(), main]) {
  await opener.click()
  await page.locator('.pswp--open').waitFor()
  await page.waitForFunction(() => document.activeElement?.classList.contains('pswp'))
  if (opener === main) {
   await page.keyboard.press('ArrowRight')
   await check(1)
  }
  await page.keyboard.press('Escape')
  await page.locator('.pswp--open').waitFor({ state: 'detached' })
  assert(await main.evaluate(button => button === document.activeElement))
 }
 await check(1)
}

await mkdir(directory,{recursive:true})
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.env.CHROMIUM_NO_SANDBOX === '1' ? ['--no-sandbox'] : []})
for(const width of [320,390,768,1440]) {
 const p=await b.newPage({viewport:{width,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>sessionStorage.setItem('thiep-da-mo','1'))
 await p.goto(base,{waitUntil:'networkidle'})
 assert.equal(await p.locator('[data-heading-photo]').count(),3)
 for(const [id,title] of [['thong-tin','details-title'],['dia-diem','locations-title'],['mung-cuoi','gift-title']]) {
  const section=p.locator(`#${id}`),photo=section.locator('[data-heading-photo]')
  await photo.scrollIntoViewIfNeeded();await photo.locator('img[data-anim="heading-image"]').evaluate(i=>i.decode());await p.waitForTimeout(950)
  const metrics=await photo.evaluate((e,title)=>({width:e.clientWidth,height:e.clientHeight,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,titleTop:document.getElementById(title).getBoundingClientRect().top,titleBottom:document.getElementById(title).getBoundingClientRect().bottom,img:(()=>{const i=e.querySelector('img[data-anim="heading-image"]');return i.complete&&i.naturalWidth>0})()}),title)
  assert(metrics.img,`${id}: photo loaded`)
  const image = photo.locator('img[data-anim="heading-image"]')
  const landscape = await image.evaluate(img => {
   const box = img.getBoundingClientRect()
   return {
    fullWidth: img.naturalWidth > img.naturalHeight && box.width / box.height >= img.naturalWidth / img.naturalHeight - 0.01,
    width: box.width,
    height: box.height,
   }
  })
  assert(landscape.fullWidth, `${id}: landscape photo keeps its full width`)
  assert(Math.abs(landscape.width - metrics.width) <= 1, `${id}: photo spans its banner`)
  assert(landscape.height <= metrics.height + 1, `${id}: photo stays inside its compact banner`)
  assert(metrics.titleTop>=metrics.top && metrics.titleBottom<=metrics.bottom,`${id}: title inside photo banner`)
  assert(metrics.titleTop>=metrics.top+metrics.height*0.55,`${id}: title stays in lower band, away from faces`)
  assert(metrics.width<=640)
  assert(landscape.height <= (width < 480 ? 236 : 284) + 1)
  assert(metrics.titleTop >= metrics.top + landscape.height * 0.9)
  assert.equal(await photo.getByText('Ảnh mẫu',{exact:true}).count(),0)
  await p.screenshot({path:`${directory}/${id}-${width}.png`})
 }
 assert.equal(await p.locator('#album [data-heading-photo], #loi-chuc [data-heading-photo]').count(),0)
 const ceremonies=p.locator('#thong-tin [data-anim="ceremony-photo"]')
 assert.equal(await ceremonies.count(),2)
 assert.equal(await ceremonies.locator('figcaption').count(),0)
 await ceremonies.first().scrollIntoViewIfNeeded()
 const daySources=await ceremonies.locator('img').evaluateAll(images=>Promise.all(images.map(async image=>{
  await image.decode()
  return image.src
 })))
 const album=p.locator('#album')
 assert.equal(await album.getByText('Ảnh minh họa mẫu',{exact:true}).count(),0)
 const thumbnails=album.locator('[data-photo-index] img')
 assert.equal(await thumbnails.count(),24)
 await thumbnails.first().scrollIntoViewIfNeeded()
 const sources=await thumbnails.evaluateAll(images=>Promise.all(images.map(async image=>{
  // Reach lazy thumbnails outside the horizontal viewport during this review.
  image.loading='eager'
  await image.decode()
  return image.src
 })))
 assert.equal(new Set(sources).size,24,'all 24 wedding photos load and are distinct')
 assert.equal(new Set([...daySources,...sources]).size,26,'the two ceremonies have their own portraits')
 await reviewAlbum(p,album,sources,width)
 assert(!/09:00|Giờ minh họa/.test(await p.locator('#dia-diem').innerText()))
 const botanical=p.locator('[data-corner] img').first()
 await botanical.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('[data-corner] img')].filter(i=>i.complete).every(i=>i.naturalWidth>0))
 assert.equal(await p.locator('img[src*="satin-"]').count(),0)
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await p.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await p.locator('[data-heading-photo] img[data-anim="heading-image"]').first().evaluate(e=>getComputedStyle(e).animationName),'none')
 await p.screenshot({path:`${directory}/full-${width}.png`,fullPage:true})
 assert.deepEqual(errors,[])
 console.log(`${width}px: 3 photo-backed headings, overlay title placement, 24 album photos, 2 ceremony portraits, no venue times, no overflow/errors OK`)
 await p.close()
}
// Browser-only fixtures exercise omitted, broken, and real-photo configurations; no Firebase writes.
for(const mode of ['omitted','broken','replacement']) {
 const p=await b.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const config=mode==='omitted'?'{}':mode==='broken'?`{'thong-tin':{image:{sources:{},img:{src:'/missing-heading-photo.webp',w:640,h:960}},alt:'Missing test photo'}}`:`{'thong-tin':{...headingPhotos['thong-tin'],focus:'50% 30%'}}`
 await p.route('**/src/content/page-content.ts*',r=>r.fulfill({contentType:'application/javascript',body:`import { wedding as saved } from '/src/content/wedding.ts';import { gallery } from '/src/content/gallery.ts';import { headingPhotos } from '/src/content/heading-photos.ts';export const wedding={...saved,gallery,headingPhotos:${config}};`}))
 await p.goto(`${devBase}#thong-tin`,{waitUntil:'networkidle'})
 await p.locator('#thong-tin').scrollIntoViewIfNeeded();await p.waitForTimeout(500)
 if(mode==='omitted'||mode==='broken') assert.equal(await p.locator('[data-heading-photo]').count(),0)
 else {assert.equal(await p.locator('[data-heading-photo]').count(),1);assert.equal(await p.locator('[data-heading-photo]').getByText('Ảnh mẫu',{exact:true}).count(),0)}
 assert(await p.locator('#details-title').isVisible())
 assert.equal(await p.locator('#thong-tin [data-heading-character]').count(),1,'calendar character survives missing/failed photos')
 assert.equal(await p.locator('#thong-tin [data-story="calendar"]').count(),1,'no duplicate calendar stage')
 assert.deepEqual(errors,[])
 console.log(`${mode}: configuration fallback OK`)
 await p.close()
}
await b.close()
