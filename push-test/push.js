// 推播測試頁：確認 GitHub Pages 上的網頁收不收得到設備保養系統發的通知（iPhone 要先加入主畫面）。
// 登記資料（推播服務的網址與這支手機的加密金鑰）只在按「送到 DEV」時，放在網址上跳到 DEV；
// DEV 的連線紀錄會記下這個網址，測試用的發送腳本從那裡讀。這一頁本身不呼叫任何 API。

// 測試專用的通知公鑰（公開的那一半，私鑰不在這個 repo）；正式上線會換一組
const VAPID = 'BKfwzH4shTi7I6fOl-UWbm0MaBDZCJCHZ1XB-68zRvnU3Le-1-jChmz5Hgj4bczZLRhHkLlZfGfp1vccxGRl0Fs'
const DEV = 'http://schedule-dev.sheico.com.kh/m/?view=me&pushtest='

const $ = (id) => document.getElementById(id)
const say = (text) => { $('status').textContent = text }
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

$('env').textContent = JSON.stringify({
  userAgent: navigator.userAgent, ios, standalone,
  serviceWorker: 'serviceWorker' in navigator, push: 'PushManager' in window,
  permission: 'Notification' in window ? Notification.permission : 'none',
}, null, 2)

let reg = null
let sub = null

function ready(s) {
  sub = s
  $('enable').hidden = true
  $('after').hidden = false
  say('通知已開啟。')
}

if (ios && !standalone) $('install').hidden = false
if (!can) {
  say(ios && !standalone ? '請先照上面的步驟加入主畫面，再從桌面的圖示打開這一頁。' : '這個瀏覽器不支援網頁通知。')
} else {
  try {
    // service worker 只管 push-test/ 這個資料夾，不影響掃描頁
    await navigator.serviceWorker.register('sw.js')
    reg = await navigator.serviceWorker.ready
    const old = await reg.pushManager.getSubscription()
    if (old && Notification.permission === 'granted') ready(old)
    else {
      $('enable').hidden = false
      say('按「開啟通知」，手機問要不要允許通知時按「允許」。')
    }
  } catch (e) {
    say('準備通知時出錯：' + e.message)
  }
}

$('enable').addEventListener('click', async () => {
  // iPhone 只在按鈕事件裡馬上問的權限才算數，所以第一件事就是問
  const p = await Notification.requestPermission()
  if (p !== 'granted') {
    say('沒有允許通知。要重來：iPhone 到「設定 → 通知 → 推播測試」打開；Android 點網址列左邊的圖示 → 權限 → 通知。')
    return
  }
  try {
    ready(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64url(VAPID) }))
  } catch (e) {
    say('登記失敗：' + e.message)
  }
})

$('local').addEventListener('click', () => {
  reg.showNotification('推播測試', { body: '這是手機自己跳的通知，不是伺服器發的。', icon: 'icon-192.png', tag: 'local' })
})

$('send').addEventListener('click', () => {
  location.href = DEV + b64url(new TextEncoder().encode(JSON.stringify(sub)))
})
