# ps-line-scan：設備、備品與儲位的 QR 掃描頁

柬廠設備保養系統（ps-line）前台的掃描頁，發佈在 <https://sheico-cambodia.github.io/ps-line-scan/>。

## 這一頁做什麼

打開手機鏡頭掃 QR，讀到就跳到設備保養前台的那一頁：

| 掃到什麼 | QR 的內容 | 跳到哪裡 |
|---|---|---|
| 設備的標籤 | 只有 SAP 資產號，12 位數字，例：`161600001446`。舊的資產標籤也是這樣 | `base` 那個網站的設備頁 `/m/?id=<SAP 資產號>` |
| 備品的標籤 | 只有料號：大寫英文字母、數字與「-」，至少一個字母，最長 50 個字，例：`WCB00000049` | 備品頁 `/m/?part=<料號>` |
| 儲位的標籤 | `LOC-<廠代碼>-<儲位代碼>`，例：`LOC-KM-A-01-01` | 儲位頁 `/m/?loc=<整串代碼>` |
| 2026-12 以前系統印的標籤 | 白名單網站的 `/m/?id=<SAP 資產號>`、`/m/?part=<編號>`、`/m/?loc=<編號>` | 同一種頁面。設備的一律換成 `base` 那一台；備品與儲位的網站要跟 `base` 相同，不同就不跳，說明這張標籤是另一個網站的，因為編號兩邊不一定相同 |

這一頁不查代碼存不存在。廠商的 QR 剛好長得像料號時也會跳過去，由前台說明系統裡沒有這個代碼。

其他內容顯示「這不是設備、備品或儲位的 QR Code」並繼續掃。只看畫面中央、大約取景框那一塊；裡面有好幾張標籤時，先挑前台要的那一種，再取最靠近中央的那一張。手機瀏覽器只准 HTTPS 網頁開相機，所以這一段放在 GitHub Pages。

規格以設備保養系統的 machine-maintenance spec「前台掃描頁」需求為準，要改這一頁的行為，先改那份 spec。

## 怎麼用

ps-line 前台標題列的「掃描」、首頁的「掃描 QR」與表單欄位旁的 QR 圖示會打開這一頁，網址帶這些參數：

| 參數 | 意思 |
|---|---|
| `base` | 讀到標籤後要跳回的網站。沒帶就用 PROD；有帶就要跟 `parse.js` 裡 `SITES` 白名單的一個完全相同，不符合時掃描頁停下來警告，不開相機、也不跳轉。 |
| `lang` | `zh`、`km`、`en`。沒帶就用這一頁上次選的語言，再沒有就看手機語言。 |
| `want` | 前台的畫面在等哪幾種標籤：`id`（設備）、`part`（備品）、`loc`（儲位），好幾種用逗號隔開，例：`part,loc`。掃到別種不跳走，說明這裡要掃哪一種，繼續掃。沒帶就什麼都收。 |

下方有手動輸入 SAP 資產號的欄位，相機打不開時用它；帶了 `want` 又沒有在等設備時用不到，不顯示。帶了 `want` 就多一顆「回到剛才的畫面」，等於按上一頁，前台會把填到一半的表單還原。

這一頁不存、不送出資產號、料號、儲位代碼、工號或其他資料，也不呼叫 ps-line 的 API；只在這支手機上記住語言選擇。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 現場用的頁面；指到已經上線的版本資料夾 |
| `next.html` | 試用頁：跟 `index.html` 一樣，指到下一版。手機試過之後用它蓋掉 `index.html`，沒有在試新版時就沒有這個檔 |
| `v3/style.css` | 樣式 |
| `v3/scan.js` | 鏡頭、解碼、跳轉、語言 |
| `v3/parse.js` | 白名單、認標籤、挑要跳去哪一張、語言選擇（瀏覽器與測試共用） |
| `v3/i18n.js` | 中文、柬文、英文字串 |
| `v2/` | 上一版，備品與儲位只認網址的標籤。`v3/` 上線後留著，給快取裡還是舊 `index.html` 的手機用，再下一次改版時刪掉 |
| `vendor/jsQR-1.4.0.js` | QR 解碼套件 [jsQR](https://github.com/cozmo/jsQR) 1.4.0 的 `dist/jsQR.js`，原封不動；授權 Apache-2.0，全文在 `vendor/jsQR-LICENSE`。瀏覽器有內建的 `BarcodeDetector` 時（Android 的 Chrome）不會載入它。它一次只認一張，兩張標籤靠在一起時常常整格讀不出來，所以 `scan.js` 從畫面中央由小到大看五種範圍。 |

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

測最新的版本資料夾（有 `next.html` 就看它指到哪裡，沒有就看 `index.html`）：`parse.js` 的規則、`i18n.js` 的三語訊息有沒有缺，以及 jsQR 讀兩三張靠在一起的標籤（Node 18 以上）。鏡頭與 Android 內建的解碼要用手機實測。

本機看畫面：`python -m http.server 8765 --bind 127.0.0.1`，開 `http://localhost:8765/?base=http%3A%2F%2Fschedule-dev.sheico.com.kh`。localhost 算安全來源，電腦有鏡頭就能開。

## 發版

GitHub Pages 的快取（瀏覽器與 CDN 都會留 10 分鐘）不看網址後面的 `?v=`，同一個網址換了內容，手機可能拿到新舊混雜的檔案。所以程式放在版本資料夾，改版就換一個新資料夾：

1. 把目前的版本資料夾複製成下一號（例：`v3/` → `v4/`），只改新資料夾裡的檔案。
2. 把 `index.html` 複製成 `next.html`，裡面的兩行（`style.css`、`scan.js`）改指到新資料夾。`index.html` 先不動。沒有動到鏡頭與解碼時（例如 `v3/` 只改認標籤的規則），不必先放試用頁，直接改 `index.html` 的兩行，跳過第 5、6 步。
3. 跑 `node --test`（測試會自己去讀 `next.html` 指到的資料夾）。
4. 推上 `main`。GitHub Pages 從 `main` 分支根目錄發佈，一兩分鐘後生效。這時現場用的還是舊版，新版只在 `next.html`。
5. 用 iPhone 與 Android 打開 <https://sheico-cambodia.github.io/ps-line-scan/next.html?base=http%3A%2F%2Fschedule-dev.sheico.com.kh> 試掃。
6. 沒問題再正式換上：`git mv -f next.html index.html`，推上 `main`。要退回，就把 `index.html` 的兩行改回舊資料夾。
7. 舊資料夾留一個版本，讓快取裡還是舊 `index.html` 的手機也拿得到完整的舊檔；再下一次改版時刪掉。

`vendor/` 的檔名帶版本號，升級 jsQR 時用新檔名，並改 `scan.js` 裡的 `JSQR`。

改白名單（例如設備保養系統改成 HTTPS、換網址）時，同時改 `parse.js` 的 `SITES` 與 `test/parse.test.js`。

---
🤖 claude-opus-5-5 · effort: xhigh · 2026-12-18
🤖 claude-opus-5-6 · effort: xhigh · 2026-12-26
