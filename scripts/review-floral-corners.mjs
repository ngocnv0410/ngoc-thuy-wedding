/** Browser review for floral corners and dimensional peonies and champagne foil streams. Guestbook is intercepted locally. */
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
  assert.equal(await page.locator('[data-botanical-shimmer]').count(),12,'each page has two champagne streams')
  assert.equal(await page.locator('[data-heading-photo] [data-botanical-shimmer]').count(),0,'photo accents stay still')
  for(const id of ids) {
   const scene=page.locator('#'+id);await scene.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));await page.waitForTimeout(80)
   await scene.locator('img[src*="botanical-floral"]').evaluateAll(es=>Promise.all(es.map(e=>{e.loading='eager';return e.decode()})))
   const ribbons=scene.locator('[data-botanical-shimmer]')
   assert(await ribbons.evaluateAll(es=>es.every(e=>getComputedStyle(e).display==='none'&&e.dataset.running==='false')),'reduced motion hides and stops foil streams')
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
 const foil=page.locator('#bia [data-botanical-shimmer]').first()
 const running=state=>page.waitForFunction(state=>document.querySelector('#bia [data-botanical-shimmer]').dataset.running===state,state)
 const pixels=()=>foil.evaluate(e=>e.toDataURL())
 assert.equal(await foil.getAttribute('data-running'),'false','opening pauses inner effects')
 await page.keyboard.press('Escape');await page.locator('#opening').waitFor({state:'detached'});await running('true')
 await page.waitForTimeout(200)
 assert(await foil.evaluate(e=>e.getContext('2d').getImageData(0,0,e.width,e.height).data.some((value,index)=>index%4===3&&value>0)),'stream paints visible foil particles')
 const before=await pixels();await page.waitForTimeout(250);assert.notEqual(await pixels(),before,'foil particles advance')
 await page.waitForTimeout(2500);await page.screenshot({path:`${directory}/bia-390-animated.png`})
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})
 await running('false');const hidden=await pixels();await page.waitForTimeout(200);assert.equal(await pixels(),hidden,'background stops drawing')
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});await running('true')
 await page.locator('#album').evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));await running('false')
 const offscreen=await pixels();await page.waitForTimeout(200);assert.equal(await pixels(),offscreen,'offscreen stops drawing')
 await page.locator('img[src*="botanical-floral"]').evaluateAll(es=>Promise.all(es.map(e=>{e.loading='eager';return e.decode()})));await page.setViewportSize({width:844,height:390});await page.locator('#bia').evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));await shape(page)
 await page.getByRole('button',{name:'Xem lại thiệp mở'}).click();await page.locator('#opening').waitFor();await running('false')
 const replay=await pixels();await page.waitForTimeout(200);assert.equal(await pixels(),replay,'replay stops drawing');await page.keyboard.press('Escape');await page.locator('#opening').waitFor({state:'detached'})
 await page.emulateMedia({reducedMotion:'reduce'});await running('false');assert.equal(await foil.evaluate(e=>getComputedStyle(e).display),'none');await page.close()
 assert.deepEqual(errors,[])
 await writeFile(`${directory}/verification.json`,JSON.stringify({viewports:report,lifecycle:true,pageErrors:errors},null,2))
 console.log('Foil paints and advances, stops drawing for opening/replay/background/offscreen/reduced motion; orientation change passed')
} finally {await browser.close()}
