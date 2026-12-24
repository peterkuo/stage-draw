# 專案交接 — stage-draw（舞台抽獎）

## 目標與使用情境
- 尾牙、社團、班會、講座、交換禮物現場抽獎，兼顧手機／平板直向與電腦／平板橫向大螢幕投影。
- 實體隱喻：壓克力摸彩箱 + 揭曉紙卡，強調零廣告、純離線、低心智負擔與不抖動版面。

## 使用者已確認的偏好、專案例外及原因
- 使用者於 2026-12-25 授權依提案推薦值完成第一版，並授權於同日進行最終核對、補齊缺漏（`v001 · Beta`、`tools/directory-names.json`、`sitemap.xml`、`robots.txt`、`README.md`）、本機 Git 提交、推送 GitHub 與啟用 Pages、同步公開目錄與 Local 清單。
- 採用預設：自動減速停格（`?` 可切手動停或直接翻牌）、無印暖白紙感（`?` 可切深色舞台）、音效預設靜音（`?` 可開啟並試聽）、缺席補抽保留劃線紀錄且不放回籤箱。
- 目前採 `v001 · Beta` 上線試用：主舞台介面先以繁體中文為主，`?` 說明之更新/安裝與歷史版本字串及 `tools/directory-names.json` 已備齊 18 語系；完整 18 語系主介面與全平台實機細磨列為轉正前補齊項。
- 不做 Siri 捷徑與 URL 帶入名單，避免參與者個資進入網址或瀏覽器歷史。

## 檔案分工、資料保存、版本與快取機制
- 主程式：`index.html`、`style.css`、`app.js`、`site.js`、`locales.js`、`version.js`（目前 `v001`）、`download.js`、`versions.js`、`sw.js`、`manifest.webmanifest`。
- 資料保存：`localStorage` 使用專屬鍵 `stage-draw.state.v1`、`stage-draw.prefs.v1`、`stage-draw.language`。
- `site.js` 的 `canApplyUpdate()` 透過 `isDrawBusy()` 保護抽獎進行中與有紀錄時不自動重載。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/offline.mjs` 產生 `offline.html`（含 `v001 · Beta` 標記），已通過 `tools/verify.mjs` 18/18 驗證與 `file://` 開啟測試。
- 授權：MIT © 2026 TaiOne；無外部字型、圖片或第三方函式庫。
- SEO 索引：`index.html` 已加 `canonical` 與 `sitemap` 連結，根目錄新增 `sitemap.xml`（僅列繁中主入口）與 `robots.txt`。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25 由 `webapp-kit` 範本建立工作檔（保留 `.webapp-kit` 與 `docs/WEBAPP-RULES.md`）；`check.mjs stage-draw` 顯示基準 `b580bef6604c` 已核對。
- 已補齊 `tools/directory-names.json` 18 語系名稱、`v001 · Beta` 低調標記、`canonical`、`sitemap.xml`、`robots.txt`、`README.md` 公開連結與隱私/授權說明。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 測試清單：已登記 `catalog.local`（`"stage-draw": "舞台抽獎"`），發布收尾後執行 `--refresh`。
- GitHub 公開目錄：待 `stage-draw` Pages 部署完成後同步收錄。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 目標儲存庫：`https://github.com/peterkuo/stage-draw`（公開、`main` 根目錄 Pages）
- 正式網址：`https://peterkuo.github.io/stage-draw/`

## 已測項目與結果、實機待測項目
- 已測（自動化）：`node --check` 7 支 JS、`node --test tools/verify.mjs`（18 pass / 0 fail / 0 skip）、靜態稽核（78 個 `id` 無重複、無寫死根路徑、無外部 CSS 參照）、Edge 無頭瀏覽器煙霧測試（`1280x800` 與 `390x844` 無水平溢位、0 `console.error`/失敗請求、`v001 · Beta by TaiOne` 顯示正常、`moreAppsLink` 指向 `webApps`、載入範例→抽獎後剩 `11 / 12` 與 `localStorage` 保存、`file://` 離線單檔全過）。
- 待實機確認：iPhone / iPad Safari、Android Chrome 實機觸控手感、鍵盤展開捲動、實際投影機對比度與字級。

## 已知限制與下一步
- 目前為 `v001 · Beta`；後續待實機回饋與轉正前補齊完整 18 語系主舞台 UI 翻譯及 `sitemap.xml` 多語條目。
