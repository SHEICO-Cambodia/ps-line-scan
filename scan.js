// 掃描頁：開後鏡頭即時掃設備的 QR，讀到 SAP 資產號就跳回設備保養前台的設備頁。
// 規格在 ps-line 的 openspec/changes/maint-scan-page（設計 D2 到 D5）。不存資料、不呼叫 ps-line 的 API。
// 改版時 index.html 與下面兩行 import 的 ?v= 一起改，手機才不會用到快取的舊檔。
import { MSG } from './i18n.js?v=1'
import { LANGS, assetFrom, pickBase, pickLang, target } from './parse.js?v=1'

const LANG_KEY = 'ps-line-scan.lang'
const HTML_LANG = { zh: 'zh-Hant-TW', km: 'km', en: 'en' }
const params = new URLSearchParams(location.search)
const base = pickBase(params.get('base'))   // null＝帶了白名單以外的網站：停下來警告，不猜（設計 D2）

const $ = (id) => document.getElementById(id)
const video = $('video')
const status = $('status')
const langSel = $('lang')
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d', { willReadFrequently: true })

let lang = pickLang(params.get('lang'), storeGet(LANG_KEY), navigator.language)
let stream = null      // 開著的鏡頭
let timer = 0          // 下一次解碼
let detector = null    // 瀏覽器內建的 BarcodeDetector；沒有就用 jsQR
let ready = null       // 解碼器準備好的 Promise
let done = false       // 已讀到資產號、正在跳轉
let shown = ['hint']   // 目前顯示的訊息，換語言時重畫
let back = 0           // 「不是設備的 QR」幾秒後換回提示

function storeGet(k) {
  try { return localStorage.getItem(k) } catch { return null }
}
function storeSet(k, v) {
  try { localStorage.setItem(k, v) } catch { /* 無痕模式存不了，不影響使用 */ }
}

const T = (key, vars = {}) => MSG[lang][key].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

function say(key, kind = '', vars = {}) {
  shown = [key, kind, vars]
  status.textContent = T(key, vars)
  status.className = kind
}

function render() {
  document.documentElement.lang = HTML_LANG[lang]
  document.title = T('title')
  const host = base ? new URL(base).host : '—'
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T(el.dataset.t, { host })
  say(...shown)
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
    s.src = 'vendor/jsQR.js?v=1'
    s.onload = resolve
    s.onerror = reject
    document.head.append(s)
  })
}

async function decode() {
  if (detector) return (await detector.detect(video))[0]?.rawValue ?? null
  const k = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight))   // 縮到長邊 800 像素以內
  canvas.width = Math.round(video.videoWidth * k)
  canvas.height = Math.round(video.videoHeight * k)
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data ?? null
}

async function tick() {
  timer = 0
  if (!stream) return
  if (video.readyState >= 2 && video.videoWidth) {
    const text = await decode().catch(() => null)
    if (!stream) return
    if (text) {
      found(text)
      if (done) return
    }
  }
  timer = setTimeout(tick, 150)
}

function found(text) {
  const id = assetFrom(text)
  if (id) return go(id)
  say('notMachine', 'err')
  clearTimeout(back)
  back = setTimeout(() => { if (shown[0] === 'notMachine') say('hint') }, 3000)
}

function go(id) {
  done = true
  stop()
  navigator.vibrate?.(80)
  say('opening', 'ok', { id })
  location.assign(target(base, id))
}

// ───────────── 鏡頭 ─────────────

async function start() {
  if (!base || stream || done || document.hidden) return
  if (!navigator.mediaDevices?.getUserMedia) return say('unsupported', 'err')
  say('starting')
  // 解碼器跟鏡頭同時準備；載入失敗下次重來
  const loading = (ready ??= makeDetector().catch((e) => { ready = null; throw e }))
  loading.catch(() => {})   // 鏡頭先失敗時，不留未處理的錯誤
  let s
  try {
    s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
  } catch (e) {
    const key = e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied'
      : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'noCamera' : 'failed'
    return say(key, 'err', { name: e?.name ?? String(e) })
  }
  try {
    await loading
  } catch {
    s.getTracks().forEach((t) => t.stop())
    return say('failed', 'err', { name: 'jsQR' })
  }
  if (stream || done || document.hidden) {   // 等權限的時候切走了，或已經開了另一個
    s.getTracks().forEach((t) => t.stop())
    return
  }
  stream = s
  video.srcObject = s
  await video.play().catch(() => {})
  say('hint')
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
if (base) $('back').href = base + '/m/'
else {
  $('back').hidden = true
  for (const el of $('manual').elements) el.disabled = true
  shown = ['badBase', 'err']
}
$('manual').addEventListener('submit', (e) => {
  e.preventDefault()
  const id = assetFrom($('asset').value)
  if (id) go(id)
  else say('badInput', 'err')
})
// 切到背景就關鏡頭（相機指示燈才會熄），回來再開；從設備頁按上一頁回來時，瀏覽器從快取還原這一頁，要重新開
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()))
window.addEventListener('pagehide', stop)
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return
  done = false
  start()
})
render()
start()
