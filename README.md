# ps-line-scan：設備 QR 掃描頁

柬廠設備保養系統（ps-line）前台的掃描頁，發佈在 <https://eddiesu.github.io/ps-line-scan/>。

## 為什麼有這一頁

設備上現有的資產標籤，QR 只有 SAP 資產號（例：`161600001446`），手機內建相機掃了只看到一串數字，不會打開設備頁。要讓網頁自己開相機掃，手機瀏覽器只准 HTTPS 網站這樣做，而 ps-line 目前只有 http。所以把「開相機、解碼、跳轉」這一小段獨立出來，放在 GitHub Pages（自帶 HTTPS），讀到資產號後跳回 ps-line 的設備頁 `/m/?id=<SAP 資產號>`。

規格以 ps-line 的 machine-maintenance spec「前台掃描頁」需求為準，要改這一頁的行為，先改那份 spec。規格與決策紀錄在 ps-line repo：`openspec/changes/maint-scan-page/`（歸檔後在 `openspec/changes/archive/`）與 `docs/adr/0016-scan-page-on-github-pages.md`。ps-line 整站改成 HTTPS 之後，掃描會搬回前台，這一頁就退場。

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
| `index.html`、`style.css` | 畫面 |
| `scan.js` | 鏡頭、解碼、跳轉、語言 |
| `parse.js` | 白名單、QR 內容轉資產號、語言選擇（瀏覽器與測試共用） |
| `i18n.js` | 中文、柬文、英文字串 |
| `vendor/jsQR.js` | QR 解碼套件 [jsQR](https://github.com/cozmo/jsQR) 1.4.0 的 `dist/jsQR.js`，原封不動；授權 Apache-2.0，全文在 `vendor/jsQR-LICENSE`。瀏覽器有內建的 `BarcodeDetector` 時（Android 的 Chrome）不會載入它。 |

## 測試

```bash
node --test
```

測 `parse.js` 的規則（Node 18 以上）。鏡頭與解碼要用手機實測。

本機看畫面：`python -m http.server 8765 --bind 127.0.0.1`，開 `http://localhost:8765/?base=http%3A%2F%2Fschedule-dev.sheico.com.kh`。localhost 算安全來源，電腦有鏡頭就能開。

## 發版

1. 改完跑 `node --test`。
2. `index.html` 裡 `style.css?v=`、`scan.js?v=`，以及 `scan.js` 裡三個 `?v=`（兩行 import 與 `vendor/jsQR.js`）一起加 1。GitHub Pages 讓瀏覽器快取 10 分鐘，不改版本號，手機可能拿到新舊混雜的檔案。
3. 推上 `main`。GitHub Pages 從 `main` 分支根目錄發佈，一兩分鐘後生效。

改白名單（例如 ps-line 改成 HTTPS、換網址）時，同時改 `parse.js` 的 `SITES` 與 `test/parse.test.js`。

---
🤖 claude-opus-5-5 · effort: xhigh · 2026-12-18
