// 掃描頁的規則（ps-line 的 openspec/changes/maint-scan-page，設計 D2、D5）：瀏覽器與 node --test 共用，不碰 DOM。

/** 可以跳回的設備保養網站，要完全相同才算；第一個是 PROD，也是沒帶 base 時的預設。
 *  ps-line 任何一台改網址（包括改成 HTTPS）時，這裡與 test/parse.test.js 要一起改。 */
export const SITES = ['http://schedule.sheico.com.kh', 'http://schedule-dev.sheico.com.kh']
export const LANGS = [['zh', '中文'], ['km', 'ខ្មែរ'], ['en', 'English']]

const HOSTS = new Set(SITES.map((s) => new URL(s).hostname))
// SAP 資產號：12 位數字，跟 ps-line 建檔的規則相同（machine-maintenance-module 設計 D3）
const SAP_NO = /^[0-9]{12}$/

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

/** QR 內容或手動輸入 → SAP 資產號；不是設備的 QR 回 null。 */
export function assetFrom(text) {
  const s = String(text ?? '').trim()
  if (/^https?:\/\//i.test(s)) {
    let u
    try {
      u = new URL(s)
    } catch {
      return null
    }
    // 系統自己印的 QR：白名單的網站、沒有埠號、路徑是 /m/，帶 id
    if (!HOSTS.has(u.hostname) || u.port || !['/m/', '/m'].includes(u.pathname)) return null
    const id = (u.searchParams.get('id') ?? '').trim()
    return SAP_NO.test(id) ? id : null
  }
  return SAP_NO.test(s) ? s : null
}

/** 要跳去的設備頁：一律跳到 base 那一台，不跳到 QR 上寫的那一台；不帶 lang，前台用手機記住的語言。 */
export const target = (base, id) => `${base}/m/?id=${encodeURIComponent(id)}`
