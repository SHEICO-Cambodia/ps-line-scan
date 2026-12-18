# ps-line-scan：設備 QR 掃描頁

柬廠設備保養系統（ps-line）前台的掃描頁，發佈在 <https://sheico-cambodia.github.io/ps-line-scan/>。

## 這一頁做什麼

打開手機鏡頭掃設備上的 QR，讀到 SAP 資產號（例：`161600001446`）就跳到設備保養前台的設備頁 `/m/?id=<SAP 資產號>`。手機瀏覽器只准 HTTPS 網頁開相機，所以這一段放在 GitHub Pages。

規格以設備保養系統的 machine-maintenance spec「前台掃描頁」需求為準，要改這一頁的行為，先改那份 spec。

## 怎麼用

ps-line 前台每一頁的標題列「掃描」與首頁的「掃描設備 QR」會打開這一頁，網址帶兩個參數：

| 參數 | 意思 |
|---|---|
| `base` | 讀到資產號後要跳回的網站。沒帶就用 PROD；有帶就要跟 `parse.js` 裡 `SITES` 白名單的一個完全相同，不符合時掃描頁停下來警告，不開相機、也不跳轉。 |
| `lang` | `zh`、`km`、`en`。沒帶就用這一頁上次選的語言，再沒有就看手機語言。 |

認得兩種 QR：只有 SAP 資產號（12 位數字）的舊標籤，以及 ps-line 自己印的 QR（白名單網站的 `/m/?id=`）。兩種都跳到 `base` 那一台。其他內容顯示「這不是設備的 QR Code」並繼續掃。下方一律有手動輸入 SAP 資產號的欄位，相機打不開時用它。

這一頁不存、不送出資產號、工號或其他資料，也不呼叫 ps-line 的 API；只在這支手機上記住語言選擇。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 畫面骨架；指到目前的版本資料夾 |
| `v1/style.css` | 樣式 |
| `v1/scan.js` | 鏡頭、解碼、跳轉、語言 |
| `v1/parse.js` | 白名單、QR 內容轉資產號、語言選擇（瀏覽器與測試共用） |
| `v1/i18n.js` | 中文、柬文、英文字串 |
| `vendor/jsQR-1.4.0.js` | QR 解碼套件 [jsQR](https://github.com/cozmo/jsQR) 1.4.0 的 `dist/jsQR.js`，原封不動；授權 Apache-2.0，全文在 `vendor/jsQR-LICENSE`。瀏覽器有內建的 `BarcodeDetector` 時（Android 的 Chrome）不會載入它。 |

## 推播測試頁（暫時的）

`push-test/` 是 2026-12-18 放的測試頁，網址 <https://sheico-cambodia.github.io/ps-line-scan/push-test/>，用來確認設備保養系統能不能把「新叫修」的通知發到員工手機。手機瀏覽器只准 HTTPS 網頁收推播，設備保養系統是 HTTP，所以先在這裡試。iPhone 要先把這一頁「加入主畫面」、從桌面圖示打開，才收得到通知（Apple 的規定，iOS 16.4 以上）。

- 頁面只登記這支手機的通知，不記工號、姓名或其他資料，也不呼叫任何 API。按「把登記資料送到 DEV」時，登記資料放在網址上跳到 DEV 的工號設定頁，順便看那裡讀不讀得到手機記的工號。
- service worker 只管 `push-test/` 這個資料夾，不影響掃描頁。
- `push.js` 裡的通知公鑰是測試專用的，私鑰不在這個 repo；正式上線換一組。
- 測完就刪掉這個資料夾，正式的通知頁照 ps-line 的規格另外做。

## 測試

```bash
node --test
```

測 `index.html` 目前指到的版本資料夾裡 `parse.js` 的規則（Node 18 以上）。鏡頭與解碼要用手機實測。

本機看畫面：`python -m http.server 8765 --bind 127.0.0.1`，開 `http://localhost:8765/?base=http%3A%2F%2Fschedule-dev.sheico.com.kh`。localhost 算安全來源，電腦有鏡頭就能開。

## 發版

GitHub Pages 的快取（瀏覽器與 CDN 都會留 10 分鐘）不看網址後面的 `?v=`，同一個網址換了內容，手機可能拿到新舊混雜的檔案。所以程式放在版本資料夾，改版就換一個新資料夾：

1. 把目前的版本資料夾複製成下一號（`v1/` → `v2/`），只改新資料夾裡的檔案。
2. `index.html` 的兩行 `v1/style.css`、`v1/scan.js` 改指到新資料夾。
3. 跑 `node --test`（測試會自己去讀 `index.html` 指到的資料夾）。
4. 推上 `main`。GitHub Pages 從 `main` 分支根目錄發佈，一兩分鐘後生效。
5. 舊資料夾留一個版本，讓快取裡還是舊 `index.html` 的手機也拿得到完整的舊檔；再下一次改版時刪掉。

`vendor/` 的檔名帶版本號，升級 jsQR 時用新檔名，並改 `scan.js` 裡的 `JSQR`。

改白名單（例如設備保養系統改成 HTTPS、換網址）時，同時改 `parse.js` 的 `SITES` 與 `test/parse.test.js`。

---
🤖 claude-opus-5-5 · effort: xhigh · 2026-12-18
