# ps-line-scan

> 分流：公司

ps-line 設備保養前台的 QR 掃描頁，用 GitHub Pages 發佈。用途、參數與檔案見 `README.md`。規格以 ps-line repo 的 `openspec/specs/machine-maintenance/spec.md`「前台掃描頁」需求為準：要改這一頁的行為，先改那份 spec。

## 沒有 DEV：推上 main 就是正式上線

DEV 與 PROD 共用這一頁，推上 `main` 一兩分鐘後兩邊同時生效。所以用下面的步驟代替 DEV 驗證，每次改 `index.html` 之前都要做：

1. `node --test` 通過。
2. 本機開 `python -m http.server 8765 --bind 127.0.0.1`，瀏覽器開 `http://localhost:8765/?base=http%3A%2F%2Fschedule-dev.sheico.com.kh`，手動輸入一個 DEV 上有的 SAP 資產號，確認跳回 DEV 的設備頁。再加上 `&want=part` 打開一次，確認沒有輸入欄、有「回到剛才的畫面」。試的是新版時，網址用 `/next.html?base=…`。
3. 改到鏡頭或解碼的程式時，再請使用者用 iPhone（Safari）與 Android（Chrome）各實測一次。手機只有 HTTPS 網頁開得了相機，所以先把新版放在試用頁 `next.html` 推上去（`index.html` 不動，現場不受影響），測過才換 `index.html`。
4. 照 `README.md`「發版」換一個新的版本資料夾（例：`v4/` → `v5/`），不要改已發佈的版本資料夾裡的檔案。

ps-line 前台的「掃描」按鈕上了 PROD 之後，推 `main` 視同 PROD 部署，要先取得使用者同意。改動走分支與 PR，不直接 commit 到 `main`。

## 這個 repo 是公開的

不要放工號、姓名、內部 IP、帳號、設定檔或任何資料。只有掃描程式、jsQR 與白名單裡的兩個主機名稱。
