# 專案交接 — stage-draw（舞台抽獎）

## 2026-12-28 v006 本機修繕，待獨立複驗

同場兩頁預開，舊頁不能覆寫已揭曉的得主。Web Locks 內重讀籤箱，若快照失效會停止操作並顯示最新結果。確認後才再次操作。動畫揭曉前再核對，缺席與替補一起寫入，撤銷確認只限原輪。未支援 Web Locks 的環境請只開一頁。離線副本不跨檔同步。

恢復與撤銷以本機紀錄為準。儲存空間不足時請保留本頁並複製得獎紀錄。手機聲音、原生分享及現場投影仍待實機核對。未發布。

## 目標與使用情境
- 尾牙、社團、班會、講座、交換禮物現場抽獎，兼顧手機／平板直向與電腦／平板橫向大螢幕投影。
- 實體隱喻：壓克力摸彩箱 + 揭曉紙卡，強調零廣告、純離線、低心智負擔與不抖動版面。

## 使用者已確認的偏好、專案例外及原因
- `2026-12-25`：第一版以 `v001 · Beta` 上線試用（主舞台繁中、`?` 說明/更新/歷史版本與 `tools/directory-names.json` 備齊 18 語系）。
- `2026-12-25`（R2 全權委任）：升級最新 `webapp-kit` 規範（`d6540e5`）、打磨 UI／無障礙／防禦性前端、實作 R053 分享按鈕、補齊 GitHub Actions CI、封存 `v001`、編版 `v002 · Beta` 並自動 `git commit`／`git push`（保留既有 `Beta` 標記不擅自轉正，且不修改 `webApps` 公開清單，由協調者統一批次同步）。
- 預設行為：自動減速停格（`?` 可切手動停或直接翻牌）、無印暖白紙感（`?` 可切深色舞台）、音效預設靜音（`?` 可開啟並試聽）、缺席補抽保留劃線紀錄且不放回籤箱。
- 刻意省略：登入／雲端同步、權重黑箱、3D 轉盤／BGM、`.xlsx` 解析依賴、URL 帶入名單與 Siri 語音捷徑。

## 檔案分工、資料保存、版本與快取機制
- 主程式：`index.html`、`style.css`、`app.js`、`site.js`、`locales.js`（18 語系含 R053 分享鍵）、`version.js`（目前 `v004`）、`download.js`、`versions.js`、`sw.js`、`manifest.webmanifest`。
- 歷史封存：`history/index.json`、`history/v001.html`（已由 `a587e3d3801f99e5d8277aee68ab0d1e81b35002` 封存，含 CSP 與獨立儲存前綴）。
- 資料保存：`localStorage` 使用專屬鍵 `stage-draw.state.v1`、`stage-draw.prefs.v1`、`stage-draw.language`，全面包 `try/catch` 並帶 `schemaVersion: 1`，支援遷移 `v001` 舊資料與損毀 JSON 安全降級。
- `site.js` 的 `canApplyUpdate()` 透過 `isDrawBusy()` 保護抽獎進行中與有紀錄時不自動重載。
- CI 與測試：`tools/verify.mjs`（靜態與離線／封存驗證）、`tools/smoke.mjs`（Playwright 桌機/手機＋核心流程＋線上 post-deploy）、`.github/workflows/verify.yml`。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/offline.mjs`（或 `node tools/prepare-preview.mjs`）產生 `offline.html`（`v004`），已通過 `tools/verify.mjs` 18/18 驗證、`stability-lint`（0 error / 0 warn）與 `stability-smoke`（5/5 gates）。
- 授權：MIT © 2026 TaiOne；零外部執行期 CDN 依賴（Zero CDN Drift），無外部字型、圖片或第三方函式庫。
- SEO 與社群卡：`index.html` 含 `canonical`、`sitemap`、`og:type`/`og:title`/`og:description`（及 `<!-- web:head -->` 內 `og:url`、`og:image`、`twitter:card`）。

## 本次更新的通用偏好與範本同步狀態
- `2026-12-26`（`v004` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕）：
  - **Top 1 本輪設定解耦**：將 `#prizeInput` 與 `#batchSelector`（擴充 1/2/3/5/10 與自訂 1–50）從 `#listDialog` 拆出至獨立 `#roundDialog`，點擊主舞台 `#prizeHeading` 即可即時修改並統一即時存檔，投影時不再暴露參與名單與重放危險鈕，徹底消除儲存分裂 Bug；`#listDialog` 專注管理參與名單。
  - **Top 2 消滅空白鍵焦點陷阱與空畫面雙紅鈕**：修正點擊頂列工具鈕（`#fullscreenBtn`、`#toggleSideBtn`、`#shareBtn` 等）後按 `Space` 誤觸原按鈕而非抽獎的焦點陷阱（點擊自動 `blur()` ＋ 全域 `keydown` 保留 `Enter` 無障礙並攔截 `Space` 抽獎）；將 `.accent-outline-btn` 改回真正的描邊次要樣式，空畫面只留單一主視覺焦點。
  - **Top 3 手機 5 人精簡橫排、公告版複製與撤銷這輪**：手機直向（≤640px）批次 `.winner-chip` 改為精簡橫排（左編號姓名、右 44px「補抽」鈕），5 人結果不擠壓主抽獎鈕；`copyHistory()` 預設輸出過濾缺席者且依獎項分組的公告版得獎名單（彈窗頁尾保留「複製含作廢紀錄」）；新增「撤銷這輪」（4 秒兩段確認放回籤箱，對已標記缺席補抽者不放回以守住公信力憲法）。
  - **基準與收斂**：`#toast` 補上 `popover="manual"`（R098 Top Layer Toast）、全螢幕自動收合頂列多餘控台與右側紀錄（純淨舞台）、移除 `#helpDialog` 工程師括號自白與未使用 `.beta-tag`、補上 `#language` 適用範圍提示、對齊 `README.md`／`AGENTS.md`／`HANDOFF.md` 版號至 `v004`。
- `2026-12-25`（R2 升級對齊 `webapp-kit` `d6540e5`）：
  - 四層 `docs/KNOWLEDGE.md`（≤ 150 行）與 `AGENTS.md` 閱讀順序／收尾 SOP 對齊。
  - 共用 CSS Design Tokens（`--radius: 12px`、`--tap-min: 44px`）、全域 `prefers-reduced-motion: reduce`、WCAG AA 深色對比修正（`--accent: #bf4a34`、`--accent-text: #e8836e`）與全互動元件 ≥ 44×44px。
  - 防禦性前端：`schemaVersion: 1`＋嚴格反序列化遷移、全域 `error`/`unhandledrejection` 逃生出口 `#errorBanner`（含 `重新載入` 與兩段確認 `重設設定`）。
  - R053 分享按鈕（歸類：成果／互動型，置於 `.topbar-actions`）：優先呼叫 `navigator.share`，否則複製乾淨網址 `https://peterkuo.github.io/stage-draw/`＋1.8s 不擠動版面 Toast，再失敗才展開 `#shareFallbackBar`；補齊 18 語系翻譯。
  - 統一微互動：複製紀錄改用 1.8s Toast（按鈕不跳寬）、`?` 開說明、`Esc` 關彈窗、`Ctrl/⌘+S` 下載單檔；修復 `resetPoolBtn` 自動復原、長按空白鍵 `event.repeat`、滾動中切換模式鎖死、`site.js` 語系降級等 4 項細節 Bug。
  - 視覺打磨：`.draw-card` 紙卡內框與滾動光暈、`.winner-single` 強調底線、`.winner-grid` 置中 `flex-wrap`（5 人對稱不左偏）。
  - `.github/workflows/verify.yml`＋`tools/smoke.mjs` 已新增。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- 本輪**未修改** `webApps` 公開清單（依委任規範交由協調者統一批次同步）。
- 既有狀態：`webApps v104` 已收錄 `stage-draw`（`Beta` 標記，`fun` 分類），待協調者同步 `v002` 版號與說明。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/stage-draw`（公開）
- 發布分支與 Pages 來源：`main` 根目錄（強制 HTTPS）
- 上一版發布基準：`a587e3d3801f99e5d8277aee68ab0d1e81b35002`（`v001 · Beta`，已封存至 `history/v001.html`）
- 正式網址：`https://peterkuo.github.io/stage-draw/`

## 已測項目與結果、實機待測項目
- 已測（自動化，`v004`）：
  - `node tools/offline.mjs` 重建離線單檔 PASS。
  - `node --check app.js`、`site.js`、`version.js` PASS。
  - `node --test tools/verify.mjs` 18 pass / 0 fail / 0 skip。
  - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs stage-draw`：PASS（0 error, 0 warn，R098 Top Layer Toast 通過）。
  - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs stage-draw`：PASS（5/5 gates）。
- 待實機確認：iPhone / iPad Safari、Android Chrome 實機觸控與原生分享選單、鍵盤展開捲動、實際投影機對比度與字級；另待觀察本次 `push` 後 GitHub Actions CI 結果。

## 已知限制與下一步
- 目前為 `v004`；後續可評估補齊完整 18 語系主舞台 UI 翻譯及 `sitemap.xml` 多語條目。

- 2026-12-27 (v005): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
