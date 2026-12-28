// 掃描頁：開後鏡頭即時掃設備、備品與儲位的 QR，讀到就跳回設備保養前台的那一頁。
// 規格在 ps-line 的 machine-maintenance spec「前台掃描頁」。
// 不存、不送出資產號、編號或工號，不呼叫 ps-line 的 API；只在手機上記住語言選擇。
import { MSG } from './i18n.js'
import { LANGS, assetFrom, centred, choose, pickBase, pickLang, pickWant, readCrops, target } from './parse.js'

const LANG_KEY = 'ps-line-scan.lang'
const HTML_LANG = { zh: 'zh-Hant-TW', km: 'km', en: 'en' }
const JSQR = new URL('../vendor/jsQR-1.4.0.js', import.meta.url).href
// LINE、Facebook、Instagram 的 App 內建瀏覽器：多半開不了相機，又不會跳權限對話框，直接請他改用瀏覽器
const IN_APP = /\bLine\/|\bFBAN\/|\bFBAV\/|\bInstagram\b/.test(navigator.userAgent)
const params = new URLSearchParams(location.search)
const base = pickBase(params.get('base'))   // null＝帶了白名單以外的網站：停下來警告，不猜
const want = pickWant(params.get('want'))   // 前台的畫面在等哪幾種標籤；null＝什麼都收
const typing = !want || want.includes('id')   // 有沒有手動輸入欄：只收資產號，沒有在等設備時用不到

const $ = (id) => document.getElementById(id)
const video = $('video')
const status = $('status')
const langSel = $('lang')
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d', { willReadFrequently: true })

let lang = pickLang(params.get('lang'), storeGet(LANG_KEY), navigator.language)
let stream = null      // 開著的鏡頭
let starting = false   // 正在開鏡頭（等權限）；pageshow 與 visibilitychange 可能同時叫 start()
let timer = 0          // 下一次解碼
let detector = null    // 瀏覽器內建的 BarcodeDetector；沒有就用 jsQR
let ready = null       // 解碼器準備好的 Promise
let done = false       // 已讀到標籤、正在跳轉
let shown = []         // 目前顯示的訊息，換語言時重畫
let back = 0           // 掃錯標籤的訊息幾秒後換回提示

function storeGet(k) {
  try { return localStorage.getItem(k) } catch { return null }
}
function storeSet(k, v) {
  try { localStorage.setItem(k, v) } catch { /* 無痕模式存不了，不影響使用 */ }
}

const T = (key, vars = {}) => MSG[lang][key].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

/** 標籤種類的說法，好幾種用「或」連起來。 */
const names = (kinds) => kinds.map((k) => T('kind_' + k)).join(T('or'))

/** vars 是函式：裡面有要翻譯的字，換語言時重算。 */
function say(key, kind = '', vars = () => ({})) {
  clearTimeout(back)
  shown = [key, kind, vars]
  draw()
}
function draw() {
  const [key, kind, vars] = shown
  status.textContent = T(key, vars())
  status.className = kind
}
const hint = () => (want ? say('hintFor', '', () => ({ want: names(want) })) : say('hint'))

function render() {
  document.documentElement.lang = HTML_LANG[lang]
  document.title = T('title')
  const host = base ? new URL(base).host : '—'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T(el.dataset.t, { host })
  draw()
}

// ───────────── 解碼 ─────────────

async function makeDetector() {
  if ('BarcodeDetector' in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        detector = new BarcodeDetector({ formats: ['qr_code'] })
        return
      }
    } catch { /* 改用 jsQR */ }
  }
  // iPhone 的 Safari 沒有 BarcodeDetector：要用時才載入 jsQR（約 250 KB），Android 不必下載
  await new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = JSQR
    s.onload = resolve
    s.onerror = reject
    document.head.append(s)
  })
}

/** 這一格畫面讀到的 QR 內容，最靠近中央的在前。 */
async function decode() {
  const w = video.videoWidth
  const h = video.videoHeight
  if (detector) return centred(await detector.detect(video), w, h)
  return readCrops((side) => jsqr(w, h, side), w, h, (texts) => choose(texts, base, want).say === 'go')
}

/** jsQR 看畫面中央邊長 side 的正方形。不縮小整個畫面，小標籤才讀得到；最多 900 像素。 */
function jsqr(w, h, side) {
  const out = Math.min(side, 900)
  canvas.width = out
  canvas.height = out
  ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, out, out)
  const img = ctx.getImageData(0, 0, out, out)
  return window.jsQR(img.data, out, out, { inversionAttempts: 'attemptBoth' })?.data
}

async function tick() {
  timer = 0
  if (!stream) return
  if (video.readyState >= 2 && video.videoWidth) {
    const texts = await decode().catch(() => [])
    if (!stream) return
    if (texts.length) {
      found(texts)
      if (done) return
    }
  }
  timer = setTimeout(tick, 150)
}

function found(texts) {
  const r = choose(texts, base, want)
  if (r.say === 'go') return go(r.label)
  // 掃到的不能用：說明原因、繼續掃，幾秒後換回提示
  say(r.say, 'err', () => ({ got: r.label && names([r.label.kind]), want: want && names(want), host: r.label?.host }))
  back = setTimeout(hint, 3000)
}

function go(label) {
  done = true
  stop()
  navigator.vibrate?.(80)
  if (label.kind === 'id') say('opening', 'ok', () => ({ id: label.id }))
  else say('openingLabel', 'ok', () => ({ got: names([label.kind]) }))
  // 取代掃描頁：在打開的頁面按上一頁，回到打開掃描頁的前台頁面；要掃下一張按標題列的「掃描」
  location.replace(target(base, label))
}

// ───────────── 鏡頭 ─────────────

async function start() {
  if (!base || stream || starting || done || document.hidden) return
  if (IN_APP) return say('inApp', 'err', () => ({ manual: typing ? T('inAppManual') : '' }))
  if (!navigator.mediaDevices?.getUserMedia) return say('unsupported', 'err')
  starting = true
  try {
    await open()
  } finally {
    starting = false
  }
}

async function open() {
  say('starting')
  // 解碼器跟鏡頭同時準備；載入失敗下次重來
  const loading = (ready ??= makeDetector().catch((e) => { ready = null; throw e }))
  loading.catch(() => {})   // 鏡頭先失敗時，不留未處理的錯誤
  let s
  try {
    // 要求較高解析度：jsQR 讀小標籤需要足夠的像素；拿不到就用鏡頭能給的
    s = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    })
  } catch (e) {
    const key = e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied'
      : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'noCamera' : 'failed'
    return say(key, 'err', () => ({ name: e?.name ?? String(e) }))
  }
  try {
    await loading
  } catch {
    s.getTracks().forEach((t) => t.stop())
    return say('failed', 'err', () => ({ name: 'jsQR' }))
  }
  if (done || document.hidden) {   // 等權限的時候切走了
    s.getTracks().forEach((t) => t.stop())
    return
  }
  stream = s
  video.srcObject = s
  await video.play().catch(() => {})
  hint()
  tick()
}

function stop() {
  clearTimeout(timer)
  timer = 0
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  video.srcObject = null
}

// ───────────── 開機 ─────────────

langSel.append(...LANGS.map(([v, label]) => new Option(label, v, false, v === lang)))
langSel.addEventListener('change', () => {
  lang = langSel.value
  storeSet(LANG_KEY, lang)
  render()
})
$('manual').hidden = !typing
$('return').hidden = !want || (!base && history.length < 2)   // 網站不合格又沒有上一頁，按了哪裡都去不了
hint()
if (base) $('back').href = base + '/m/'
else {
  $('back').hidden = true
  for (const el of $('manual').elements) el.disabled = true
  say('badBase', 'err')
}
$('manual').addEventListener('submit', (e) => {
  e.preventDefault()
  const id = assetFrom($('asset').value)
  if (id) go({ kind: 'id', id })
  else say('badInput', 'err')
})
// 不掃了，回到等著掃標籤的那個畫面，填到一半的內容前台會還原；另開分頁打開的沒有上一頁，回前台首頁
$('return').addEventListener('click', () => {
  if (history.length > 1) history.back()
  else if (base) location.replace(base + '/m/')
})
// 切到背景就關鏡頭（相機指示燈才會熄），回來再開；瀏覽器從快取還原這一頁時（pageshow）也重開
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()))
window.addEventListener('pagehide', stop)
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return
  done = false
  start()
})
render()
start()
