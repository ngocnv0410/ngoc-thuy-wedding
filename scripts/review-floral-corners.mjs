/** Browser review for floral corners and the viewport champagne sweep. Guestbook is intercepted locally. */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
let chromium
try { ({chromium}=await import('playwright')) } catch {
  if (!process.env.CODEX_NODE_MODULES) throw new Error('Install Playwright or set CODEX_NODE_MODULES.')
  ;({chromium}=createRequire(resolve(process.env.CODEX_NODE_MODULES,'package.json'))('playwright'))
}
const base=process.env.WEDDING_BASE||'http://127.0.0.1:5181/'
const directory=process.env.REVIEW_DIR||'output/floral-corners'
await mkdir(directory,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const errors=[], report=[]
async function setup(page) {
 page.on('pageerror',error=>errors.push(error.message))
 await page.route('**/src/lib/firebase-config.ts*',route=>route.fulfill({contentType:'application/javascript',body:'export const guestbookEnabled=true; export const guestbookConfig=undefined;'}))
 await page.route('**/src/lib/wishes.ts*',route=>route.fulfill({contentType:'application/javascript',body:`
  export function watchWishes(cb) { cb([],false); return ()=>{} }
  export function watchGuestWish(cb) { cb(null); return ()=>{} }
  export async function sendWish() { throw new Error('This review never sends wishes') }
 `}))
}
const shape=async page=>{
 const corners=await page.locator('[data-corner][data-variant]').evaluateAll(es=>es.map(e=>{
  const img=e.querySelector('img'),box=getComputedStyle(img),paint=getComputedStyle(e)
  return {variant:e.dataset.variant,width:e.getBoundingClientRect().width,ratio:parseFloat(box.width)/parseFloat(box.height),natural:img.naturalWidth/img.naturalHeight,loaded:img.complete&&img.naturalWidth>0,events:paint.pointerEvents}
 }))
 for(const c of corners) {assert(c.loaded,'floral image loads');assert(Math.abs(c.ratio-640/747)<.002,`floral image keeps its ratio: ${JSON.stringify(c)}`);assert.equal(c.events,'none')}
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal overflow')
}
try {
 for(const [width,height] of [[320,568],[390,844],[768,1024],[1920,1080],[2560,1080],[568,320]]) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});await setup(page)
  await page.goto(`${base}#bia`,{waitUntil:'networkidle'});await page.keyboard.press('Escape');await page.locator('#opening').waitFor({state:'detached'});await page.evaluate(()=>document.fonts.ready)
  const ids=['bia','thong-tin','dia-diem','album','loi-chuc','mung-cuoi']
  const sweep=page.locator('[data-champagne-sweep]')
  assert.equal(await sweep.count(),1,'one sweep serves all chapters')
  assert.equal(await sweep.evaluate(e=>getComputedStyle(e).display),'none','reduced motion hides the sweep')
  assert.equal(await sweep.getAttribute('data-running'),'false','reduced motion stops painting')
  for(const id of ids) {
   const scene=page.locator('#'+id);await scene.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));await page.waitForTimeout(80)
   await scene.locator('img[src*="botanical-floral"]').evaluateAll(es=>Promise.all(es.map(e=>{e.loading='eager';return e.decode()})))
   if([390,768,1920].includes(width))await page.screenshot({path:`${directory}/${id}-${width}.png`})
  }
  await shape(page)
  await page.locator('#bia').evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}))
  await page.getByRole('link',{name:'Xem lịch lễ',exact:true}).click();await page.waitForTimeout(100)
  assert(await page.locator('#thong-tin').evaluate(e=>Math.abs(e.getBoundingClientRect().top)<2),'quick navigation works')
  await page.locator('#album [data-photo-index]').first().click();await page.locator('.pswp--open').waitFor();await page.keyboard.press('Escape');await page.locator('.pswp--open').waitFor({state:'detached'})
  await page.locator('#mung-cuoi button[aria-haspopup="dialog"]').first().click();const dialog=page.locator('dialog[open]');await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
  await page.locator('#loi-chuc').evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));await page.getByLabel('Tên của bạn').fill('Khách kiểm tra');await page.getByLabel('Lời chúc',{exact:true}).fill('Chúc hai bạn hạnh phúc.');assert.equal(await page.getByLabel('Tên của bạn').inputValue(),'Khách kiểm tra')
  report.push({width,height,passed:true});console.log(`${width}x${height}: floral ratio, all scenes, static motion preference, navigation, album, QR and form passed`)
  await page.close()
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});await setup(page);await page.goto(base,{waitUntil:'networkidle'});await page.waitForTimeout(1700)
 const sweep=page.locator('[data-champagne-sweep]')
 const running=(state,chapter)=>page.waitForFunction(({state,chapter})=>{
   const canvas=document.querySelector('[data-champagne-sweep]')
   return canvas?.dataset.running===state&&(!chapter||canvas.dataset.chapter===chapter)
 },{state,chapter})
 const pixels=()=>sweep.evaluate(e=>e.toDataURL())
 const hasLight=e=>e.getContext('2d').getImageData(0,0,e.width,e.height).data.some((value,index)=>index%4===3&&value>0)
 const go=id=>page.locator(`#${id}`).evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}))
 assert.equal(await sweep.count(),0,'no sweep while the wedding doors are open')
 await page.keyboard.press('Escape')
 await page.locator('#opening').waitFor({state:'detached'})
 assert.equal(await sweep.getAttribute('data-running'),'false','cover waits before the first pass')
 await running('true','bia')
 await page.waitForFunction(hasLight,await sweep.elementHandle())
 const before=await pixels()
 await page.waitForTimeout(200)
 assert.notEqual(await pixels(),before,'foil travels across the screen')
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})
 await running('false')
 assert.equal(await sweep.evaluate(hasLight),false,'a hidden tab clears the sweep')
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
 await running('true','bia')
 await running('false','bia')
 const restStarted=Date.now()
 await running('true','bia')
 const restTime=Date.now()-restStarted
 assert(restTime>=3700&&restTime<5000,`cover resumes after about four seconds (${restTime}ms)`)

 await page.mouse.move(190,500)
 await page.mouse.wheel(0,220)
 await page.waitForFunction(()=>window.scrollY>0)
 assert.equal(await sweep.getAttribute('data-running'),'true','wheel scrolling keeps the current sweep active')
 await go('album')
 assert.equal(await sweep.getAttribute('data-running'),'true','crossing chapters keeps the current sweep active')
 await running('false','bia')
 await running('true','album')
 await page.locator('#album [data-photo-index]').first().click()
 await page.locator('.pswp--open').waitFor()
 await running('false')
 assert.equal(await sweep.evaluate(hasLight),false,'lightbox clears the sweep')
 await page.waitForFunction(()=>document.activeElement?.classList.contains('pswp'))
 await page.keyboard.press('Escape')
 await page.locator('.pswp--open').waitFor({state:'detached'})
 await running('true','album')

 const gift=page.locator('#mung-cuoi button[aria-haspopup="dialog"]').first()
 await gift.scrollIntoViewIfNeeded()
 await running('true','mung-cuoi')
 await gift.click()
 const dialog=page.locator('dialog[open]')
 await dialog.waitFor()
 await running('false')
 assert.equal(await sweep.evaluate(hasLight),false,'QR dialog clears the sweep')
 await page.keyboard.press('Escape')
 await dialog.waitFor({state:'hidden'})
 await running('true','mung-cuoi')
 await running('false')
 await go('thong-tin')
 await running('true','thong-tin')
 await go('mung-cuoi')
 await running('false','thong-tin')
 await page.waitForTimeout(4400)
 assert.equal(await sweep.getAttribute('data-running'),'false','a completed chapter does not repeat')

 await page.setViewportSize({width:844,height:390})
 await go('bia')
 await running('true','bia')
 const bounds=await sweep.boundingBox()
 assert.equal(bounds.width,844,'sweep follows viewport width after rotation')
 assert.equal(bounds.height,390,'sweep follows viewport height after rotation')
 await page.getByRole('button',{name:'Xem lại thiệp mở'}).click()
 await page.locator('#opening').waitFor()
 assert.equal(await sweep.count(),0,'replay removes the sweep')
 await page.keyboard.press('Escape')
 await page.locator('#opening').waitFor({state:'detached'})
 await page.emulateMedia({reducedMotion:'reduce'})
 await running('false')
 assert.equal(await sweep.evaluate(e=>getComputedStyle(e).display),'none')
 await page.close()
 assert.deepEqual(errors,[])
 await writeFile(`${directory}/verification.json`,JSON.stringify({viewports:report,lifecycle:true,pageErrors:errors},null,2))
 console.log('Sweep lifecycle passed for cover, chapters, scrolling, album and QR dialogs, replay, resize, hidden tab and reduced motion')
} finally {await browser.close()}
