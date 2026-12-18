// 推播測試頁的 service worker：收到推播就跳通知；點通知時，只打開設備保養系統（PROD 或 DEV）的網址。
const SITES = ['http://schedule.sheico.com.kh/', 'http://schedule-dev.sheico.com.kh/']

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = { body: e.data.text() }
  }
  e.waitUntil(self.registration.showNotification(d.title || '推播測試', {
    body: d.body || '', icon: 'icon-192.png', tag: d.tag, data: { url: d.url },
  }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = e.notification.data && e.notification.data.url
  if (url && SITES.some((s) => url.startsWith(s))) e.waitUntil(self.clients.openWindow(url))
})
