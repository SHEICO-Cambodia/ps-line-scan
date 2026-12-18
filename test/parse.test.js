// node --test：parse.js 的規則，對應 ps-line machine-maintenance spec「前台掃描頁」的情境
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// 測 index.html 現在用的那個版本資料夾（v1/、v2/…），改版後不必改這裡
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const dir = html.match(/src="(v\d+)\/scan\.js"/)[1]
const { assetFrom, pickBase, pickLang, target } = await import(`../${dir}/parse.js`)

const PROD = 'http://schedule.sheico.com.kh'
const DEV = 'http://schedule-dev.sheico.com.kh'

test('舊資產標籤：只有 SAP 資產號', () => {
  assert.equal(assetFrom('161600001446'), '161600001446')
  assert.equal(assetFrom('  161600001446\n'), '161600001446')
  assert.equal(target(PROD, assetFrom('161600001446')), 'http://schedule.sheico.com.kh/m/?id=161600001446')
})

test('系統自己的 QR：白名單網站的 /m/?id=', () => {
  assert.equal(assetFrom('http://schedule.sheico.com.kh/m/?id=161600001446'), '161600001446')
  assert.equal(assetFrom('http://schedule-dev.sheico.com.kh/m?id=161600001446'), '161600001446')
  assert.equal(assetFrom('HTTP://SCHEDULE.SHEICO.COM.KH/m/?id=161600001446'), '161600001446')
  assert.equal(assetFrom('https://schedule.sheico.com.kh/m/?id=161600001446'), '161600001446')   // 之後改 HTTPS 也認得
})

test('DEV 掃 PROD 的 QR 仍留在 DEV', () => {
  const id = assetFrom('http://schedule.sheico.com.kh/m/?id=161600001446')
  assert.equal(target(pickBase(DEV), id), 'http://schedule-dev.sheico.com.kh/m/?id=161600001446')
})

test('不是設備的 QR', () => {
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
    'SN-20231115-0042',   // 廠商序號這類別的純文字 QR
    '1616 0000 1446',
    '１６１６００００１４４６',   // 全形數字
  ]) assert.equal(assetFrom(s), null, s)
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

test('資產號要 URL 編碼', () => {
  assert.equal(target(PROD, '161600001446'), 'http://schedule.sheico.com.kh/m/?id=161600001446')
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
