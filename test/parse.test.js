// node --test：parse.js 的規則，對應 ps-line openspec/changes/maint-scan-page 的 spec 情境
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assetFrom, pickBase, pickLang, target } from '../parse.js'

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
    'http://schedule.sheico.com.kh/m/?id=<script>',
    'javascript:alert(1)',
    'data:text/html,hi',
    '',
    '   ',
    '-161600001446',
    '1616 0000 1446',
    '１６１６００００１４４６',   // 全形數字
    'x'.repeat(41),
  ]) assert.equal(assetFrom(s), null, s)
  assert.equal(assetFrom('x'.repeat(40)), 'x'.repeat(40))
})

test('base 只接受白名單，否則 PROD', () => {
  assert.equal(pickBase(DEV), DEV)
  assert.equal(pickBase(PROD), PROD)
  for (const s of [null, '', 'https://example.com', DEV + '/', 'HTTP://schedule-dev.sheico.com.kh', 'http://evil@schedule-dev.sheico.com.kh'])
    assert.equal(pickBase(s), PROD, String(s))
})

test('資產號要 URL 編碼', () => {
  assert.equal(target(PROD, 'A/1'), 'http://schedule.sheico.com.kh/m/?id=A%2F1')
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
