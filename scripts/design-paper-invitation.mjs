/** Standalone paper-invitation previews. Does not build or modify the online invitation. */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import QRCode from 'qrcode'
import sharp from 'sharp'
import jsQR from 'jsqr'
import { wedding } from '../src/content/wedding.ts'

const root = resolve(import.meta.dirname, '..')
const silk = process.argv.includes('--silk')
const title = silk ? 'Một sợi duyên' : 'Chung một mái vòm'
const out = resolve(root, silk ? 'output/paper-invitation-02' : 'output/paper-invitation')
const url = 'https://ngocnv0410.github.io/ngoc-thuy-wedding/'
await mkdir(out, { recursive: true })
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const { groom, bride } = wedding.couple

// Fonts are embedded, including their Vietnamese subsets, so the review HTML works offline.
let fonts = ''
for (const [family, weight] of [['alex-brush', '400'], ['cormorant-garamond', '400'], ['cormorant-garamond', '500'], ['cormorant-garamond', '400-italic'], ['be-vietnam-pro', '400'], ['be-vietnam-pro', '500']]) {
  const folder = resolve(root, 'node_modules/@fontsource', family)
  let css = await readFile(resolve(folder, `${weight}.css`), 'utf8')
  const files = [...new Set([...css.matchAll(/url\((\.\/files\/[^)]+)\)/g)].map((m) => m[1]))]
  for (const file of files) {
    const mime = file.endsWith('woff2') ? 'font/woff2' : 'font/woff'
    css = css.replaceAll(file, `data:${mime};base64,${(await readFile(resolve(folder, file))).toString('base64')}`)
  }
  fonts += css
}

const qr = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4, color: { dark: '#302720', light: '#ffffff' } })
const qrUri = `data:image/svg+xml;base64,${Buffer.from(qr).toString('base64')}`

// Restrained line botanical, drawn as vectors rather than a stock floral frame.
const leaf = `<svg class="sprig" viewBox="0 0 140 205" fill="none" aria-hidden="true">
  <path d="M27 194C33 149 71 92 105 20M41 156C32 135 30 114 34 94M61 120C84 115 101 101 111 86M80 82C71 62 74 48 77 37" stroke="#85866a" stroke-width="1.05"/>
  <g fill="#85866a" fill-opacity=".11" stroke="#85866a" stroke-width=".7">
  <path d="M34 107C14 100 17 80 22 69C35 80 39 94 34 107Z"/><path d="M44 155C23 149 19 130 22 116C37 126 45 140 44 155Z"/>
  <path d="M59 123C77 102 97 99 113 100C104 115 81 127 59 123Z"/><path d="M78 87C64 74 63 56 65 45C78 56 83 72 78 87Z"/>
  <path d="M90 60C105 40 121 34 133 34C126 50 111 59 90 60Z"/><path d="M104 26C101 13 110 3 117 0C120 12 115 24 104 26Z"/>
  </g><path d="M34 188C66 163 89 147 117 138M75 158C81 143 91 137 99 135" stroke="#c6a66b" stroke-width=".9"/>
  <g fill="#c6a66b"><circle cx="117" cy="138" r="2.4"/><circle cx="103" cy="145" r="1.7"/><circle cx="99" cy="135" r="1.9"/><circle cx="90" cy="154" r="2"/></g>
</svg>`

const arches = `<svg class="arches" viewBox="0 0 300 340" fill="none" aria-hidden="true"><path d="M34 312V120a96 96 0 0 1 192 0v192" stroke="#b69660" stroke-width=".85"/><path d="M77 312V120a96 96 0 0 1 192 0v192" stroke="#b69660" stroke-width=".85"/><path d="M34 312h235" stroke="#b69660" stroke-width=".65"/><path d="M42 302V122a88 88 0 0 1 176 0" stroke="#c6a66b" stroke-opacity=".38" stroke-width=".65"/></svg>`
const seal = `<div class="mini-mark"><svg viewBox="0 0 65 65" fill="none"><path d="M8 56V25a20 20 0 0 1 40 0v31M20 56V25a20 20 0 0 1 40 0v31" stroke="currentColor" stroke-width=".8"/></svg><span>N &amp; T</span></div>`
const monogram = `<svg class="monogram-lettering" viewBox="0 0 300 340" aria-label="N và T"><defs><linearGradient id="champagne" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#795929"/><stop offset=".4" stop-color="#bb985f"/><stop offset=".65" stop-color="#937039"/><stop offset="1" stop-color="#c3a36a"/></linearGradient></defs><text x="143" y="215" text-anchor="middle" font-family="Alex Brush" font-size="106" fill="url(#champagne)">N<tspan font-family="Cormorant Garamond" font-size="30" font-style="italic"> &amp; </tspan>T</text></svg>`
const front = `<article class="panel front" aria-label="Bìa trước"><p class="eyebrow top-label">THIỆP MỜI CƯỚI</p><div class="emblem">${arches}${monogram}</div><div class="front-names">Ngọc <span>&amp;</span> Thủy</div><div class="little-rule"></div><p class="front-poem">Cùng viết tiếp câu chuyện yêu thương</p>${leaf}</article>`
const back = `<article class="panel back" aria-label="Bìa sau">${seal}<p class="thanks">Sự hiện diện của bạn<br>là niềm vui của chúng mình.</p><img class="qr" alt="QR mở thiệp cưới online" src="${qrUri}"><p class="qr-caption">Quét mã mở thiệp cưới online</p><div class="back-signature">Ngọc &amp; Thủy</div><div class="back-bottom">TRÂN TRỌNG CẢM ƠN</div>${leaf}</article>`
const family = (who, label) => `<div class="family"><p class="eyebrow">${label}</p><p>Ông ${esc(who.father)}</p><p>Bà ${esc(who.mother)}</p></div>`
const left = `<article class="panel family-page" aria-label="Thông tin hai gia đình"><p class="eyebrow inside-top">LỄ THÀNH HÔN</p><p class="announce">Hai gia đình trân trọng báo tin vui</p><div class="full-names"><span>${esc(groom.fullName)}</span><i>&amp;</i><span>${esc(bride.fullName)}</span></div><div class="family-rule"></div><div class="families">${family(groom, 'NHÀ TRAI')}${family(bride, 'NHÀ GÁI')}</div><p class="family-foot">Từ hôm nay, chung một mái nhà.</p>${leaf}</article>`
function right(side) {
  const isGroom = side === 'groom'
  return `<article class="panel invite-page" aria-label="Lời mời ${isGroom ? 'nhà trai' : 'nhà gái'}"><p class="eyebrow inside-top">GIA ĐÌNH ${isGroom ? 'NHÀ TRAI' : 'NHÀ GÁI'}</p><h2>Trân trọng kính mời</h2><div class="guest"><span>.....................................................................</span></div><p class="invite-copy">Đến dự bữa tiệc thân mật<br>chung vui cùng gia đình chúng tôi<br>nhân ngày thành hôn của hai con.</p><div class="event-details"><div><span class="event-label">THỜI GIAN</span><p>Giờ: <em>[Chờ xác nhận]</em></p><p>Ngày: <em>[Chờ xác nhận]</em></p></div><div><span class="event-label">ĐỊA ĐIỂM ĐÃI TIỆC</span><p><em>[Chờ xác nhận]</em></p></div></div><p class="welcome">Hân hạnh đón tiếp!</p><span class="end-diamond">◇</span></article>`
}
const spread = (id, content, cls = '') => `<section id="${id}" class="spread ${cls}">${content}</section>`

const css = `
${fonts}
*{box-sizing:border-box}html,body{margin:0}body{background:#e5dcd0;color:#302720;font-family:'Be Vietnam Pro',sans-serif}p,h2{margin:0}article{position:relative}
:root{--ivory:#f8f4ec;--gold:#b69660;--olive:#85866a;--brown:#302720;--muted:#6b5d50}
.spread{width:240mm;height:180mm;display:flex;overflow:hidden;position:relative;background:var(--ivory)}
.panel{width:120mm;height:180mm;flex:none;overflow:hidden;text-align:center;background:var(--ivory);isolation:isolate}
.panel:after{content:'';position:absolute;inset:0;pointer-events:none;z-index:10;opacity:.065;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.72' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23918373' filter='url(%23n)' opacity='.5' d='M0 0h200v200H0z'/%3E%3C/svg%3E")}
.eyebrow{font-size:10pt;font-weight:400;letter-spacing:.22em;color:var(--muted)}
.top-label{position:absolute;top:17mm;left:0;right:0}.front{background:radial-gradient(ellipse at 100% 90%,#f0e5da80,transparent 60%),var(--ivory)}
.emblem{position:absolute;width:78mm;height:90mm;left:21mm;top:29mm}.arches{width:100%;height:100%;position:absolute;inset:0}
.monogram-lettering{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 1px 0 #fff8e6)}
.front-names{position:absolute;top:123mm;left:4mm;right:4mm;font-family:'Alex Brush';font-size:14mm;white-space:nowrap;line-height:1.4}.front-names span{font-family:'Cormorant Garamond';font-style:italic;font-size:8mm;margin:0 2mm;color:#a8823f}
.little-rule{position:absolute;top:149mm;left:54mm;width:12mm;height:.2mm;background:var(--gold)}
.front-poem{position:absolute;top:156mm;left:0;right:0;font-family:'Cormorant Garamond';font-style:italic;font-size:11pt;color:var(--muted)}
.sprig{position:absolute;width:28mm;height:41mm;pointer-events:none;z-index:-1}.front>.sprig{bottom:1mm;right:-3mm;opacity:.67;transform:rotate(-4deg)}
.back{background:radial-gradient(ellipse at 0% 0%,#ecdccf80,transparent 61%),var(--ivory)}
.mini-mark{position:absolute;width:16mm;height:16mm;left:52mm;top:19mm;color:var(--gold)}.mini-mark svg{width:100%;height:100%}.mini-mark span{position:absolute;top:5mm;left:0;right:0;font-family:'Alex Brush';font-size:5mm}
.thanks{position:absolute;top:51mm;left:10mm;right:10mm;font-family:'Cormorant Garamond';font-size:16pt;line-height:1.5}
.qr{position:absolute;top:84mm;left:46mm;width:28mm;height:28mm;image-rendering:pixelated;background:#fff}
.qr-caption{position:absolute;top:117mm;left:0;right:0;font-size:10pt;color:var(--muted)}
.back-signature{position:absolute;top:133mm;left:0;right:0;font-family:'Alex Brush';font-size:9mm;color:#8b703f}.back-bottom{position:absolute;bottom:15mm;left:0;right:0;font-size:10pt;letter-spacing:.15em;color:var(--muted)}
.back>.sprig{left:-3mm;bottom:19mm;opacity:.65;transform:scaleX(-1) rotate(6deg)}
.inside-top{position:absolute;top:17mm;left:0;right:0;font-size:10pt;letter-spacing:.17em}
.family-page{background:radial-gradient(ellipse at 0 100%,#ecdccf60,transparent 66%),var(--ivory)}
.announce{position:absolute;top:32mm;left:0;right:0;font-family:'Cormorant Garamond';font-size:12pt;color:var(--muted)}
.full-names{position:absolute;top:49mm;left:5mm;right:5mm;font-family:'Alex Brush';font-size:10.9mm;line-height:1.25;display:flex;align-items:center;flex-direction:column;gap:1mm}
.full-names i{font-family:'Cormorant Garamond';font-size:8mm;color:#a8823f;line-height:1.2}
.family-rule{position:absolute;top:104mm;left:54mm;width:12mm;height:.2mm;background:var(--gold)}
.families{position:absolute;top:116mm;left:8mm;right:8mm;display:grid;grid-template-columns:1fr 1fr;gap:2mm}.family .eyebrow{font-size:10pt;letter-spacing:.1em;color:#777857;margin-bottom:4mm}.family>p:not(.eyebrow){font-size:10pt;line-height:1.95;white-space:nowrap}
.family-foot{position:absolute;bottom:18mm;left:0;right:0;font-family:'Cormorant Garamond';font-size:12pt;font-style:italic;color:var(--muted)}.family-page>.sprig{bottom:-2mm;left:-4mm;transform:scaleX(-1);opacity:.45;width:24mm;height:35mm}
.invite-page{background:#f8f4ec}.invite-page:before{content:'';position:absolute;top:12mm;bottom:12mm;left:0;width:1px;background:linear-gradient(transparent,#c5b69c55,transparent)}
.invite-page h2{position:absolute;top:32mm;left:0;right:0;font-family:'Cormorant Garamond';font-size:24pt;font-weight:400;line-height:1.3}
.guest{position:absolute;top:53mm;left:15mm;right:15mm;font-size:10pt;line-height:1.8;color:#9a8b79;white-space:nowrap;overflow:hidden;letter-spacing:.05em}
.invite-copy{position:absolute;top:69mm;left:8mm;right:8mm;font-family:'Cormorant Garamond';font-size:14pt;line-height:1.45}
.event-details{position:absolute;top:104mm;left:15mm;right:15mm;display:flex;flex-direction:column;gap:6mm}.event-label{display:block;font-size:10pt;letter-spacing:.13em;color:#727351;margin-bottom:2mm}.event-details p{font-size:10pt;line-height:1.9;color:var(--muted)}.event-details em{font-style:normal;color:#6b5d50}
.welcome{position:absolute;top:153mm;left:0;right:0;font-family:'Alex Brush';font-size:9mm;color:#8b703f}.end-diamond{position:absolute;bottom:8mm;left:0;right:0;font-family:'Cormorant Garamond';font-size:16pt;color:var(--gold)}
.artifacts{display:flex;flex-direction:column;gap:50px;padding:30px;width:max-content}
.board{width:1600px;height:1200px;position:relative;overflow:hidden;background:radial-gradient(ellipse at 22% 10%,#f4eee5,transparent 70%),linear-gradient(125deg,#e8dfd3,#d8ccbc);isolation:isolate}
.board:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(3deg,transparent 0 3px,#fff2 3px 4px);opacity:.4;z-index:-1}
.board-head{position:absolute;left:95px;top:70px}.board-kicker{font-size:13px;letter-spacing:.28em;color:#766b5a;margin-bottom:18px}.board-head h1{margin:0;font-family:'Cormorant Garamond';font-weight:400;font-size:78px;line-height:.95;letter-spacing:-.02em}.board-head h1 i{font-weight:400;color:#957745}.board-sub{margin-top:22px;font-size:14px;color:#726655;line-height:1.8}
.mock-open{position:absolute;left:90px;top:447px;width:240mm;height:180mm;transform-origin:top left;transform:rotate(-6deg) scale(.92);box-shadow:0 38px 45px -18px #59432b66,0 2px 5px #58442c33}
.mock-open .panel:first-child{background-image:linear-gradient(90deg,#fff0 90%,#7b644512 99%,#6b543c22)}.mock-open .panel:last-child{background-image:linear-gradient(90deg,#6b543c20,transparent 6%,#fff2 65%)}
.mock-closed{position:absolute;left:1070px;top:117px;width:120mm;height:180mm;transform-origin:top left;transform:rotate(8deg) scale(.94);box-shadow:4px 4px 0 #e6dacc,5px 5px 0 #f5ede0,10px 10px 0 #e4d6c5,0 36px 48px -12px #59432b66}
.board-caption{position:absolute;left:1110px;top:870px;width:330px}.board-caption .caption-title{font-family:'Cormorant Garamond';font-size:28px;margin-bottom:17px}.board-caption p{font-size:14px;line-height:1.9;color:#6b5d50}.palette{display:flex;gap:9px;margin-top:27px}.palette span{width:24px;height:24px;border-radius:50%;border:1px solid #30272012}
.board-footer{position:absolute;left:95px;right:95px;bottom:43px;display:flex;justify-content:space-between;font-size:12px;letter-spacing:.11em;color:#786a58}
`
const design = silk ? (await import('./paper-invitation-silk.mjs')).createDesign({ fonts, qrUri, groom, bride, esc, spread }) : { front, back, left, right, css }
const outside = spread('outside', design.back + design.front)
const groomInside = spread('inside-groom', design.left + design.right('groom'))
const brideInside = spread('inside-bride', design.left + design.right('bride'))
const board = `<section id="overview" class="board"><header class="board-head"><p class="board-kicker">NGỌC &amp; THỦY · WEDDING STATIONERY</p><h1>Chung một<br><i>mái vòm.</i></h1><p class="board-sub">Một lời mời, một khởi đầu.<br>Kem ngà · Champagne · Olive</p></header><div class="mock-open">${spread('mock-inside', left + right('groom'))}</div><div class="mock-closed">${front}</div><div class="board-caption"><p class="caption-title">Ngọc &amp; Thủy</p><p>Thiệp gập đôi · 12 × 18 cm<br>Hai nét vòm, một mái nhà.<br>Chữ lồng N &amp; T ánh champagne.</p><div class="palette"><span style="background:#f8f4ec"></span><span style="background:#ecdccf"></span><span style="background:#c6a66b"></span><span style="background:#85866a"></span><span style="background:#302720"></span></div></div><footer class="board-footer"><span>CHUNG MỘT MÁI VÒM / 01</span><span>MẪU THIẾT KẾ · NỘI DUNG TIỆC CHỜ XÁC NHẬN</span></footer></section>`

await writeFile(resolve(out, 'preview.html'), `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ngọc & Thủy — ${title}</title><style>${design.css}</style><main class="artifacts">${design.board || board}${outside}${groomInside}${brideInside}</main></html>`)

// Prefer the optional project Playwright; fall back to the desktop's bundled runtime.
let chromium
try { ({ chromium } = await import('playwright')) } catch {
  const runtime = process.env.CODEX_NODE_MODULES || 'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1111-570-0_26.1111.570.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules'
  const requireRuntime = createRequire(resolve(runtime, 'package.json'))
  ;({ chromium } = requireRuntime('playwright'))
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage({ viewport: { width: 1700, height: 1300 }, deviceScaleFactor: 4 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(pathToFileURL(resolve(out, 'preview.html')).href)
await page.evaluate(() => document.fonts.ready)
await page.locator('img.qr').first().evaluate((img) => img.decode())

const checks = await page.evaluate(() => {
  const ids = ['outside', 'inside-groom', 'inside-bride']
  const problems = []
  for (const id of ids) {
    const spread = document.getElementById(id)
    for (const panel of spread.children) {
      const bounds = panel.getBoundingClientRect()
      for (const el of panel.querySelectorAll('p,h2,.front-names,.full-names span,.full-names i,.mini-mark span,.qr-caption,.back-signature,.event-label')) {
        const r = el.getBoundingClientRect()
        if (r.left < bounds.left - 1 || r.right > bounds.right + 1 || r.top < bounds.top || r.bottom > bounds.bottom) problems.push(`${id}: outside panel: ${el.textContent}`)
        if (el.scrollWidth > el.clientWidth + 2) problems.push(`${id}: text overflow: ${el.textContent}`)
        if (el.matches('p,.event-label') && parseFloat(getComputedStyle(el).fontSize) < 13.33) problems.push(`${id}: small text: ${el.textContent}`)
      }
    }
  }
  return { problems, fontsLoaded: document.fonts.check('16px "Cormorant Garamond"') && document.fonts.check('16px "Be Vietnam Pro"'), qrWidth: document.querySelector('#outside .qr').getBoundingClientRect().width }
})
assert.deepEqual(checks.problems, [])
assert(checks.fontsLoaded)
assert(Math.abs(checks.qrWidth - 28 * 96 / 25.4) < .1)
assert.deepEqual(errors, [])

const outputs = [['overview', '01-phoi-canh.png'], ['outside', '02-mat-ngoai.png'], ['inside-groom', '03-mat-trong-nha-trai.png'], ['inside-bride', '04-mat-trong-nha-gai.png']]
const report = { destination: url, qrMillimeters: 28, placeholderCountPerVariant: 3, outputs: [], checks }
for (const [id, filename] of outputs) {
  const target = resolve(out, filename)
  await page.locator(`#${id}`).screenshot({ path: target, animations: 'disabled' })
  // Add physical pixel density metadata without changing pixels.
  const png = await readFile(target)
  await sharp(png).withMetadata({ density: 384 }).png().toFile(`${target}.tmp.png`)
  const converted = await readFile(`${target}.tmp.png`)
  await writeFile(target, converted)
  const { width, height } = await sharp(target).metadata()
  report.outputs.push({ filename, width, height })
}

// Decode the QR from the actual exported outside spread, also after a 50% reduction.
const box = await page.locator('#outside .qr').evaluate((el) => {
  const r = el.getBoundingClientRect(), parent = document.getElementById('outside').getBoundingClientRect()
  return { left: Math.round((r.left - parent.left) * 4), top: Math.round((r.top - parent.top) * 4), width: Math.round(r.width * 4), height: Math.round(r.height * 4) }
})
for (const scale of [1, .5]) {
  const { data, info } = await sharp(resolve(out, '02-mat-ngoai.png')).extract(box).resize({ width: Math.round(box.width * scale) }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height)
  assert.equal(decoded?.data, url, `Exported QR decodes at scale ${scale}`)
}
for (const id of ['inside-groom', 'inside-bride']) {
  const text = await page.locator(`#${id}`).innerText()
  for (const person of [groom, bride]) for (const key of ['fullName', 'father', 'mother']) assert(text.includes(person[key]))
  assert.equal(text.match(/\[Chờ xác nhận\]/g)?.length, 3)
  assert(!/09:00|11:00|26\/12|27\/12/.test(text))
}
await browser.close()
const response = await fetch(url)
assert(response.ok, `Online invitation returns ${response.status}`)
assert((await response.text()).includes('<div id="root">'))
report.onlineStatus = response.status
report.qrDecodedFromExport = true
await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2))
await writeFile(resolve(out, 'README.md'), `# Ngọc & Thủy — ${title}\n\nBộ mẫu xem trước thiệp gập đôi, khổ đóng 120 × 180 mm, khổ mở 240 × 180 mm.\n\n- 01-phoi-canh.png: phối cảnh tổng thể.\n- 02-mat-ngoai.png: bìa sau bên trái, bìa trước bên phải.\n- 03-mat-trong-nha-trai.png: lời mời gia đình nhà trai.\n- 04-mat-trong-nha-gai.png: lời mời gia đình nhà gái.\n\nNgày, giờ và địa điểm đãi tiệc là [Chờ xác nhận]. Chưa dùng để gửi in chính thức. Hiệu ứng giấy và champagne là mô phỏng màn hình, không phải bản tách màu ép kim.\n\nQR 28 mm có vùng trống 4 module, mã hóa trực tiếp ${url}, đã giải mã lại từ PNG xuất ở hai kích cỡ. Website được kiểm tra trả HTTP ${response.status}.\n\nMở preview.html để xem bản dựng tự chứa phông chữ và QR. Xem verification.json cho kết quả kiểm tra. Dựng lại: node scripts/design-paper-invitation.mjs${silk ? ' --silk' : ''} (Playwright tùy chọn hoặc runtime desktop).\n`)
// Temporary render buffers are confined to this output directory.
const { unlink } = await import('node:fs/promises')
for (const [, filename] of outputs) await unlink(resolve(out, `${filename}.tmp.png`))
console.log(JSON.stringify(report, null, 2))
