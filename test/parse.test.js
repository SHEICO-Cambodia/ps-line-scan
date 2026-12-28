// node --test：parse.js 的規則，對應 ps-line machine-maintenance spec「前台掃描頁」的情境
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// 測最新的那個版本資料夾（v1/、v2/…）：有試用頁 next.html 就看它指到哪裡，沒有就看 index.html。改版後不必改這裡
const at = (f) => new URL('../' + f, import.meta.url)
const html = readFileSync(existsSync(at('next.html')) ? at('next.html') : at('index.html'), 'utf8')
const dir = html.match(/src="(v\d+)\/scan\.js"/)[1]
const { KINDS, assetFrom, centred, choose, labelFrom, pickBase, pickLang, pickWant, readCrops, target } = await import(`../${dir}/parse.js`)
const { MSG } = await import(`../${dir}/i18n.js`)

const PROD = 'http://schedule.sheico.com.kh'
const DEV = 'http://schedule-dev.sheico.com.kh'
/** 掃到這些 QR（最靠近中央的在前）會怎樣：要跳去的網址，或不跳的原因。 */
const jump = (texts, base, want = null) => {
  const r = choose([texts].flat(), base, want)
  return r.say === 'go' ? target(base, r.label) : r.say
}

test('設備：只有 SAP 資產號（舊資產標籤也是這樣）', () => {
  assert.equal(assetFrom('161600001446'), '161600001446')
  assert.equal(assetFrom('  161600001446\n'), '161600001446')
  assert.deepEqual(labelFrom('161600001446'), { kind: 'id', id: '161600001446', host: null })
  assert.equal(jump('161600001446', PROD), 'http://schedule.sheico.com.kh/m/?id=161600001446')
})

test('以前印的設備 QR：白名單網站的 /m/?id=', () => {
  assert.equal(assetFrom('http://schedule.sheico.com.kh/m/?id=161600001446'), '161600001446')
  assert.equal(assetFrom('http://schedule-dev.sheico.com.kh/m?id=161600001446'), '161600001446')
  assert.equal(assetFrom('HTTP://SCHEDULE.SHEICO.COM.KH/m/?id=161600001446'), '161600001446')
  assert.equal(assetFrom('https://schedule.sheico.com.kh/m/?id=161600001446'), '161600001446')   // 之後改 HTTPS 也認得
})

test('DEV 掃 PROD 的 QR 仍留在 DEV', () => {
  assert.equal(jump('http://schedule.sheico.com.kh/m/?id=161600001446', DEV), 'http://schedule-dev.sheico.com.kh/m/?id=161600001446')
})

test('備品與儲位：只放代碼，跳到 base 那一台', () => {
  assert.deepEqual(labelFrom(' WCB00000049\n'), { kind: 'part', id: 'WCB00000049', host: null })
  assert.deepEqual(labelFrom('LOC-KM-A-01-01'), { kind: 'loc', id: 'LOC-KM-A-01-01', host: null })
  assert.equal(jump('WCB00000049', PROD), 'http://schedule.sheico.com.kh/m/?part=WCB00000049')
  assert.equal(jump('WCB00000049', DEV), 'http://schedule-dev.sheico.com.kh/m/?part=WCB00000049')
  assert.equal(jump('LOC-KM-A-01-01', DEV), 'http://schedule-dev.sheico.com.kh/m/?loc=LOC-KM-A-01-01')
  assert.equal(jump('LOC-KM-A 區/1', PROD), 'http://schedule.sheico.com.kh/m/?loc=LOC-KM-A%20%E5%8D%80%2F1')   // 儲位代碼的寫法由各廠自己訂
  for (const s of ['400-10573X', 'A', 'XLOC-1', 'A'.repeat(50)]) assert.equal(labelFrom(s)?.kind, 'part', s)
  for (const s of ['400-10573', 'LOC-', 'LOC-KM', 'LOC-KM-', 'loc-km-a', 'A'.repeat(51)]) assert.equal(labelFrom(s), null, s)
})

test('以前印的備品與儲位標籤：跳到同一個網址', () => {
  assert.equal(jump('http://schedule.sheico.com.kh/m/?part=1024', PROD), 'http://schedule.sheico.com.kh/m/?part=1024')
  assert.equal(jump('http://schedule-dev.sheico.com.kh/m/?loc=12', DEV), 'http://schedule-dev.sheico.com.kh/m/?loc=12')
  // 只比主機名稱，不看 http 或 https；跳去的網址用 base 的
  assert.equal(jump('https://schedule.sheico.com.kh/m/?part=1024', PROD), 'http://schedule.sheico.com.kh/m/?part=1024')
})

test('以前印的、另一個網站的備品與儲位標籤：不跳，編號不一定相同', () => {
  assert.equal(jump('http://schedule.sheico.com.kh/m/?loc=12', DEV), 'otherSite')
  assert.equal(jump('http://schedule-dev.sheico.com.kh/m/?part=1024', PROD), 'otherSite')
})

test('want：前台在等哪幾種', () => {
  assert.deepEqual(pickWant('part'), ['part'])
  assert.deepEqual(pickWant('part,loc'), ['part', 'loc'])
  assert.deepEqual(pickWant('loc,id'), ['id', 'loc'])
  assert.deepEqual(pickWant('part,box'), ['part'])
  for (const s of [null, undefined, '', 'box', 'PART']) assert.equal(pickWant(s), null, s)
})

test('掃到別種標籤：不跳，說明掃到的是哪一種', () => {
  const part = 'http://schedule.sheico.com.kh/m/?part=1024'
  const loc = 'http://schedule.sheico.com.kh/m/?loc=12'
  assert.equal(jump(loc, PROD, ['part']), 'wrongKind')
  assert.equal(choose([loc], PROD, ['part']).label.kind, 'loc')
  assert.equal(jump(part, PROD, ['id']), 'wrongKind')
  assert.equal(jump('161600001446', PROD, ['part', 'loc']), 'wrongKind')
  assert.equal(jump(part, DEV, ['id']), 'wrongKind')   // 種類不對，又是另一個網站的：先說種類
  assert.equal(jump(part, PROD, ['part', 'loc']), part)
  assert.equal(jump(loc, PROD, ['part', 'loc']), loc)
  assert.equal(jump('LOC-KM-A-01-01', PROD, ['part']), 'wrongKind')
  assert.equal(jump('WCB00000049', PROD, ['id', 'loc']), 'wrongKind')
  assert.equal(jump('WIFI:S:Factory;T:WPA;P:12345678;;', PROD, ['part']), 'notLabel')
})

test('同時讀到好幾張：先挑種類對的，再取最靠近中央的', () => {
  const part = (n) => `${PROD}/m/?part=${n}`
  const loc = `${PROD}/m/?loc=12`
  assert.equal(jump([loc, part(7), part(8)], PROD, ['part']), part(7))
  assert.equal(jump([loc, part(7)], PROD), loc)
  assert.equal(jump(['S/N 20231115', part(7)], PROD), part(7))   // 旁邊廠商的 QR 不影響
  assert.equal(jump([`${DEV}/m/?part=7`, part(8)], PROD), 'otherSite')   // 他對準的是另一個網站的那張，不改跳旁邊的
  assert.equal(jump(['LOC-KM-A-01-01', 'WCB00000049', part(8)], PROD, ['part']), `${PROD}/m/?part=WCB00000049`)   // 新舊標籤貼在一起
})

test('最靠近畫面中央的排前面，框外的不算', () => {
  const at = (rawValue, x, y) => ({ rawValue, boundingBox: { x: x - 50, y: y - 50, width: 100, height: 100 } })
  // 直拿手機的畫面：1080 × 1920，中央是 (540, 960)，看的正方形是邊長 810
  assert.deepEqual(centred([at('左', 300, 960), at('中', 560, 980), at('下', 540, 1200)], 1080, 1920), ['中', '左', '下'])
  assert.deepEqual(centred([at('框外', 540, 1500), at('框內', 540, 1300)], 1080, 1920), ['框內'])
  assert.deepEqual(centred([at('框外', 60, 960)], 1080, 1920), [])
  assert.deepEqual(centred([], 1080, 1920), [])
  // 橫拿：1920 × 1080，看的正方形是邊長 594
  assert.deepEqual(centred([at('框外', 1300, 540), at('框內', 1200, 540)], 1920, 1080), ['框內'])
  // 跟挑選接起來：儲位在正中央、兩張備品在旁邊，等備品時取比較近的那一張
  const near = centred([at(`${PROD}/m/?part=8`, 540, 700), at(`${PROD}/m/?loc=12`, 540, 960), at(`${PROD}/m/?part=7`, 540, 1160)], 1080, 1920)
  assert.equal(jump(near, PROD, ['part']), `${PROD}/m/?part=7`)
})

test('一個網址帶兩種參數：跟前台一樣先看設備', () => {
  assert.equal(jump(`${PROD}/m/?part=7&id=161600001446`, PROD), `${PROD}/m/?id=161600001446`)
  assert.equal(jump(`${PROD}/m/?loc=12&part=7`, PROD), `${PROD}/m/?part=7`)
})

// ───── iPhone 的路徑：真的用 jsQR 讀畫出來的標籤 ─────

const mod = { exports: {} }
new Function('module', 'exports', readFileSync(at('vendor/jsQR-1.4.0.js'), 'utf8'))(mod, mod.exports)
const jsQR = mod.exports.default ?? mod.exports
// 三張以前印的標籤的 QR 圖樣（一列一列的黑白格，base64），內容是 http://schedule.sheico.com.kh/m/?…；只放代碼的格子更大，更好讀
const QR = {
  'part=1024': { n: 29, bits: Buffer.from('/sXr/BJikG6WNrt1CmXbrBouwWp5B/qqr+AdfgCLsl/JZe8/xdZqw9EXxDWuLME4jvHsLeWguLQNw0Oj/FbnaxzIj0jacyCHPjm0/IBmvEf7jGuwRS8aus9fjdKfA26I0R8ENLG/6hatAA==', 'base64') },
  'part=1025': { n: 29, bits: Buffer.from('/twr/BBTUG6zuLt0qeXbp4YuwUVlB/qqr+AARgCjM5kqoF74/cnk+rEESg97MLCAqe2fyZ1DKZU1IGtyO0tgGtv09MbiI9MJDbQo/QBdpHf61KowRVcZumafldAOxG6p3ycEmz+P7crcgA==', 'base64') },
  'loc=12': { n: 29, bits: Buffer.from('/h37/BKZUG6O/rt0okXbptouwWvpB/qqr+AFTgCWlYUBqDRSerCVPXrfcusvPeWodg4Ridky470fij5V/FPPsjht5JO2GySHOe0Z+gBFDF/4A6pQWHUVujHP3dXg/K6ZmDsEoZUv7ratAA==', 'base64') },
}
/** 直拿、離標籤 15 公分的畫面。labels：[內容, 直的位置 mm]，標籤 24 mm 見方、白底，後面是灰的；中央是 0。回傳 readCrops 要的 read()。 */
function camera(labels) {
  const mm = 0.779 * 150 / 1080   // 一個像素是幾 mm
  const dark = (x, y) => {
    for (const [name, cy] of labels) {
      const { n, bits } = QR[name]
      if (Math.abs(x) >= 12 || Math.abs(y - cy) >= 12) continue
      const i = Math.floor((y - cy + 12) / 24 * (n + 4)) - 2   // 白邊 2 格
      const j = Math.floor((x + 12) / 24 * (n + 4)) - 2
      return i >= 0 && j >= 0 && i < n && j < n && bits[(i * n + j) >> 3] >> (7 - (i * n + j) % 8) & 1 ? 30 : 235
    }
    return 140
  }
  return (side) => {
    const img = new Uint8ClampedArray(side * side * 4).fill(255)
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) img.fill(dark((x + 0.5 - side / 2) * mm, (y + 0.5 - side / 2) * mm), (y * side + x) * 4, (y * side + x) * 4 + 3)
    return jsQR(img, side, side, { inversionAttempts: 'attemptBoth' })?.data
  }
}
const scan = (labels, want) => jump(readCrops(camera(labels), 1080, 1920, (t) => choose(t, PROD, want).say === 'go'), PROD, want)

test('iPhone：標籤靠在一起，讀到對準的那一張', () => {
  const part = `${PROD}/m/?part=1024`
  assert.equal(scan([['part=1024', 0]], ['part']), part)
  assert.equal(scan([['part=1024', 0], ['part=1025', -39], ['part=1025', 39]], ['part']), part)   // 上下各一張，間隔 15 mm
  assert.equal(scan([['part=1024', 0], ['part=1025', -27], ['part=1025', 27]], ['part']), part)   // 間隔 3 mm
  assert.equal(scan([['part=1024', 0], ['loc=12', -36]], ['part']), part)
  assert.equal(scan([['loc=12', 0]], ['part']), 'wrongKind')
  assert.equal(scan([], ['part']), 'notLabel')   // 什麼都沒讀到時，scan.js 不會走到這裡
})

test('手動輸入只收 SAP 資產號或設備 QR 的網址', () => {
  assert.equal(assetFrom('http://schedule.sheico.com.kh/m/?part=1024'), null)
  assert.equal(assetFrom('http://schedule.sheico.com.kh/m/?loc=12'), null)
  assert.equal(assetFrom('1024'), null)
  assert.equal(assetFrom('WCB00000049'), null)
})

test('不是設備、備品或儲位的 QR', () => {
  for (const s of [
    'WIFI:S:Factory;T:WPA;P:12345678;;',
    'https://example.com/m/?id=161600001446',
    'http://schedule.sheico.com.kh.example.com/m/?id=161600001446',
    'http://schedule.sheico.com.kh:8080/m/?id=161600001446',
    'http://schedule.sheico.com.kh/admin/?id=161600001446',
    'http://schedule.sheico.com.kh/m/',
    'http://schedule.sheico.com.kh/m/?id=ABC',
    'javascript:alert(1)',
    'data:text/html,hi',
    '',
    '   ',
    '16160000144',        // 11 碼
    '1616000014460',      // 13 碼
    '161600001446-0',     // 帶次編號：要等確認過舊標籤的實際內容再決定
    '4710088412345',      // 商品條碼的號碼
    'Lot 20231115',       // 有空白或小寫的，不是料號
    'sn-20231115-0042',
    'WCB00000049 ×2',
    '1616 0000 1446',
    '１６１６００００１４４６',   // 全形數字
    'https://example.com/m/?part=1024',
    'http://schedule.sheico.com.kh:8080/m/?part=1024',
    'http://schedule.sheico.com.kh/admin/?part=1024',
    'http://schedule.sheico.com.kh/m/?part=',
    'http://schedule.sheico.com.kh/m/?part=ABC',
    'http://schedule.sheico.com.kh/m/?part=-1',
    'http://schedule.sheico.com.kh/m/?part=1.5',
    'http://schedule.sheico.com.kh/m/?part=0',
    'http://schedule.sheico.com.kh/m/?loc=12%26id%3D1',
    'http://schedule.sheico.com.kh/m/?view=stock',
    '1024',               // 只有編號：不知道是備品還是儲位
  ]) {
    assert.equal(labelFrom(s), null, s)
    assert.equal(assetFrom(s), null, s)
    assert.equal(jump(s, PROD), 'notLabel', s)
  }
})

test('base：沒帶用 PROD；有帶要完全相同，否則 null', () => {
  assert.equal(pickBase(DEV), DEV)
  assert.equal(pickBase(PROD), PROD)
  assert.equal(pickBase(null), PROD)
  assert.equal(pickBase(''), PROD)
  for (const s of ['https://example.com', DEV + '/', 'HTTP://schedule-dev.sheico.com.kh', 'http://evil@schedule-dev.sheico.com.kh',
    'https://schedule-dev.sheico.com.kh'])
    assert.equal(pickBase(s), null, s)
})

test('語言：網址、上次選擇、手機語言，都不認得用英文', () => {
  assert.equal(pickLang('km', 'zh', 'en-US'), 'km')
  assert.equal(pickLang('fr', null, 'zh-TW'), 'zh')
  assert.equal(pickLang(null, 'en', 'km-KH'), 'en')
  assert.equal(pickLang(null, null, 'km-KH'), 'km')
  assert.equal(pickLang(null, null, 'zh-Hant-TW'), 'zh')
  assert.equal(pickLang(null, null, 'vi-VN'), 'en')
  assert.equal(pickLang('kmx', null, undefined), 'en')
})

test('三語的訊息一樣多，要填的空格也一樣', () => {
  for (const k of ['notLabel', 'wrongKind', 'otherSite', ...KINDS.map((x) => 'kind_' + x)]) assert.ok(MSG.zh[k], k)   // 程式組出來的鍵
  const holes = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, (v.match(/\{\w+\}/g) ?? []).sort()]))
  assert.deepEqual(holes(MSG.km), holes(MSG.zh))
  assert.deepEqual(holes(MSG.en), holes(MSG.zh))
})
