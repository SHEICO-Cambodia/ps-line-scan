// 掃描頁的規則（ps-line 的 machine-maintenance spec「前台掃描頁」）：瀏覽器與 node --test 共用，不碰 DOM。

/** 可以跳回的設備保養網站，要完全相同才算；第一個是 PROD，也是沒帶 base 時的預設。
 *  ps-line 任何一台改網址（包括改成 HTTPS）時，這裡與 test/parse.test.js 要一起改。 */
export const SITES = ['http://schedule.sheico.com.kh', 'http://schedule-dev.sheico.com.kh']
export const LANGS = [['zh', '中文'], ['km', 'ខ្មែរ'], ['en', 'English']]

const HOSTS = new Set(SITES.map((s) => new URL(s).hostname))
// SAP 資產號：12 位數字，跟 ps-line 建檔的規則相同（machine-maintenance-module 設計 D3）
const SAP_NO = /^[0-9]{12}$/
// 儲位的標籤：LOC-<廠代碼>-<儲位代碼>；儲位代碼的寫法由各廠自己訂
const LOC = /^LOC-[A-Z0-9]{1,10}-\S(.{0,48}\S)?$/
// 備品的標籤：料號，大寫英數與 -，至少一個字母；ps-line 新增料號時擋下不合規則的，才跟資產號、儲位分得開
const PART_NO = /^(?!LOC-)(?=.*[A-Z])[A-Z0-9-]{1,50}$/
// 以前印的備品與儲位標籤，網址裡的編號：ps-line 資料表的流水號
const ROW_ID = /^[1-9][0-9]{0,9}$/

/** 三種標籤，也是跳去的網址用的參數名稱：設備（SAP 資產號）、備品、儲位。 */
export const KINDS = ['id', 'part', 'loc']
/** 看畫面中央多大的正方形（邊長，像素），大約是取景框的大小；框外的 QR 不算。畫面區是直的，橫拿時鏡頭左右被裁掉，框比較小。 */
export const viewSide = (w, h) => Math.min(w, h) * (w > h ? 0.55 : 0.75)
/** jsQR 由小到大看這幾種範圍（佔 viewSide 的比例）。見 readCrops。 */
const CROPS = [0.3, 0.4, 0.55, 0.75, 1]

/** 網址參數 base：沒帶用 PROD；有帶就要跟白名單的一個完全相同，否則回 null（掃描頁停下來警告，不猜）。 */
export function pickBase(value) {
  if (value === null || value === undefined || value === '') return SITES[0]
  return SITES.includes(value) ? value : null
}

/** 語言：依序取第一個認得的（網址的 lang、上次的選擇、手機語言 zh-TW 這種）；都不認得用英文。 */
export function pickLang(...candidates) {
  for (const c of candidates) {
    const v = String(c ?? '').toLowerCase()
    const hit = LANGS.find(([code]) => v === code || v.startsWith(code + '-'))
    if (hit) return hit[0]
  }
  return 'en'
}

/** 網址參數 want：前台的畫面在等哪幾種標籤，用逗號隔開；沒帶或都不認得回 null＝什麼都收。 */
export function pickWant(value) {
  const asked = String(value ?? '').split(',')
  const hit = KINDS.filter((k) => asked.includes(k))
  return hit.length ? hit : null
}

/** QR 內容 → { kind, id, host }；不是設備、備品或儲位的 QR 回 null。標籤只放代碼；以前印的是網址，host 是上面寫的網站，只放代碼的沒有。 */
export function labelFrom(text) {
  const s = String(text ?? '').trim()
  if (SAP_NO.test(s)) return { kind: 'id', id: s, host: null }
  if (LOC.test(s)) return { kind: 'loc', id: s, host: null }
  if (PART_NO.test(s)) return { kind: 'part', id: s, host: null }
  if (!/^https?:\/\//i.test(s)) return null
  let u
  try {
    u = new URL(s)
  } catch {
    return null
  }
  // 2026-12 以前系統印的 QR：白名單的網站、沒有埠號、路徑是 /m/，帶 id、part 或 loc
  if (!HOSTS.has(u.hostname) || u.port || !['/m/', '/m'].includes(u.pathname)) return null
  const kind = KINDS.find((k) => u.searchParams.get(k))
  const id = kind && u.searchParams.get(kind).trim()
  return kind && (kind === 'id' ? SAP_NO : ROW_ID).test(id) ? { kind, id, host: u.hostname } : null
}

/** 手動輸入 → SAP 資產號；只收資產號或設備 QR 的網址，其他回 null。 */
export function assetFrom(text) {
  const label = labelFrom(text)
  return label?.kind === 'id' ? label.id : null
}

/** 內建解碼器一次讀到的好幾個 QR → 內容，最靠近畫面中央的排前面。只留中心點在畫面中央那塊正方形裡的：
 *  櫃子上的標籤靠得很近，不這樣做會跳到框外、使用者沒有在對的那一張。w、h 是畫面的大小。 */
export function centred(codes, w, h) {
  const half = viewSide(w, h) / 2
  return codes
    .map(({ rawValue, boundingBox: b }) => ({ rawValue, x: Math.abs(b.x + b.width / 2 - w / 2), y: Math.abs(b.y + b.height / 2 - h / 2) }))
    .filter((c) => c.x <= half && c.y <= half)
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    .map((c) => c.rawValue)
}

/**
 * jsQR 一次只認一張，範圍裡有兩張以上時常常整格讀不出來（兩張的定位方塊會混在一起）。所以從畫面中央由小到大看：
 * 小範圍裡通常只剩使用者對準的那一張。讀到的內容照順序就是最靠近中央的在前。
 * read(side)：看中央邊長 side 像素的正方形，回傳內容，沒讀到回 null。enough(texts)：已經夠了就不再看更大的範圍。
 */
export function readCrops(read, w, h, enough) {
  const texts = []
  for (const k of CROPS) {
    const text = read(Math.round(viewSide(w, h) * k))
    if (!text) continue
    texts.push(text)
    if (enough(texts)) break
  }
  return texts
}

/**
 * 讀到的 QR 內容（最靠近中央的在前）→ { say, label }。say 是 'go' 就跳去 label；其他是不跳的原因，同時是訊息的鍵：
 * notLabel 都不是認得的標籤；wrongKind 前台的畫面等的不是這一種；otherSite 標籤是另一個網站的。
 * 先挑種類對的，再看最靠近中央的那一張是哪個網站的：他對準的就是那一張，不改跳旁邊的。
 * 只有以前印的備品與儲位標籤要看網站：上面是系統編號，兩邊不一定相同。只放代碼的與設備的，一律用 base 那一台。
 */
export function choose(texts, base, want) {
  const labels = texts.map(labelFrom).filter(Boolean)
  if (!labels.length) return { say: 'notLabel', label: null }
  const label = labels.find((l) => !want || want.includes(l.kind))
  if (!label) return { say: 'wrongKind', label: labels[0] }
  if (label.kind !== 'id' && label.host && label.host !== new URL(base).hostname) return { say: 'otherSite', label }
  return { say: 'go', label }
}

/** 要跳去的頁面：一律在 base 那一台；不帶 lang，前台用手機記住的語言。 */
export const target = (base, { kind, id }) => `${base}/m/?${kind}=${encodeURIComponent(id)}`
