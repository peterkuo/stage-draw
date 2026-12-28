# stage-draw 專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `stage-draw` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- （目前無衝突；`v002 · Beta` 主舞台仍為繁中，待實機回饋與轉正前決定是否全量翻譯 18 語系主介面並移除 `Beta` 標記。）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 為尾牙、社團、班會、講座與交換禮物提供零廣告、純離線、大螢幕清晰、貼上名單即抽且具公信力的投影抽獎器（壓克力摸彩箱 + 揭曉紙卡）。

### 🏛️ 不可動憲法原則
- **純離線零廣告舞台**：任何核心流程不得依賴網路、登入或後端；`offline.html` 必須單檔 `file://` 可直接開抽（Zero CDN Drift）。
- **公信力與隱私優先**：不加入權重黑箱或內定名單；缺席補抽必須保留原劃線紀錄且不將缺席者放回籤箱；嚴禁將參與者名單或結果放進分享網址或瀏覽器歷史。
- **版面零抖動**：主舞台揭曉卡高度、計數器（等寬數字）、主按鍵與 Toast 提示位置保持穩定；「缺席・補抽」保留固定高度槽位。
- **無聲音訊禁令**：絕不使用無聲音訊防休眠；Web Audio 音效預設靜音。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- `2026-12-25`：授權依提案推薦值完成第一版並以 `v001 · Beta` 上線試用（主舞台繁中、`?` 說明與目錄名 18 語系）。
- `2026-12-25`：授權 R2 全面升級最新規範（`webapp-kit` `d6540e5`）、UI 打磨、實作 R053 分享鍵、自動封存舊版、CI 與 `git`／`gh` 發布（維持既有 `Beta` 標記不擅自轉正）。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

> 用白話記錄「AI 知道、但真人未必清楚」的平台限制、隱藏假設與技術取捨代價。

- `2026-12-25`｜**歷史封存正則檢查（`tools/history.mjs` 與 `tools/verify.mjs`）**｜封存工具會掃描 `offline.html`：嚴禁出現 `href=`、`src=`、`fetch(`、`serviceWorker`、`goatcounter`、`location.reload`，且所有 `localStorage` 呼叫只能用 `.getItem(`、`.setItem(`、`.removeItem(`（註解或 `localStorage.clear()` 都會失敗）｜解法：R042 連結採 `app.js` 動態 `setAttribute('href', ...)`、全域錯誤自救按鈕採 `history.go(0)` 重載、不放 `og:url`/`og:image` 進 `offline.html`（只放 `<!-- web:head -->` 內），未來擴充亦須遵守。
- `2026-12-25`｜**R053 分享網址只帶乾淨正式網址**｜舞台抽獎屬互動／成果型工具，分享鍵放在主頁頂列，但因名單屬現場個資，點擊僅分享 `https://peterkuo.github.io/stage-draw/`（絕不夾帶名單或抽獎參數）｜未來若真需「獎項設定範本分享」，須另行確認不含個資。
- `2026-12-25`｜**深色模式與對比度取捨**｜原 `v001` 深色模式的 `--accent: #d45c44` 配白字僅 `3.84:1`、文字配深底僅 `4.05:1`（未達 WCAG AA `4.5:1`），`v002` 改為按鈕底 `--accent: #bf4a34`（約 `4.88:1`）並新增亮色前景字 `--accent-text: #e8836e`（約 `5.92:1`），兼顧視覺調性與投影可讀性。
- `2026-12-25`｜**`navigator.share` 在桌機／無頭瀏覽器的差異**｜部分 Chromium/Edge 環境存在 `navigator.share` 函式但無使用者手勢或未支援分享面板時會拒絕；程式僅在 `AbortError`（使用者主動取消）靜默退出，其餘錯誤自動降級為剪貼簿複製與 1.8s Toast，兩者皆不可用才展開底部手動複製列 `#shareFallbackBar`。
- `2026-12-25`｜**本機網路 DNS 與線上 smoke 限制**｜`v001` 發布時本機曾遇 DNS 解析異常無法直連 `peterkuo.github.io`，故 `.github/workflows/verify.yml` 的 `post-deploy` 檢查設為 `continue-on-error: true` 並保留 GitHub Actions 雲端驗證；實機手機與投影機驗收仍須人工確認。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 領域與參考關係

本案依第一層投影摸彩箱原則，無對局、撲克或連線發牌，也沒有指定母版。抽籤及缺席軌跡以本案為準。

```knowledge-links
{"app":"stage-draw","domain":"多人聚會","secondary":["現場抽獎","投影主持"],"families":[],"links":[]}
```

- 2026-12-28 v006｜同一場次只由看到最新籤箱的頁面主持。在 Web Locks 內比對持久化快照，發現其他頁有異動則停止本次操作，讀回最新紀錄，由主持人再次決定。自動揭曉前再核對一次，缺席與補抽同筆寫入。未支援 Web Locks 時限單頁使用。

### 關鍵決策（為何這樣做）
- `2026-12-25`｜**實體隱喻與風格**｜壓克力摸彩箱 + 揭曉紙卡，無印暖白紙感（`#f5f3ec` / `#fffef9` / `#b8432e`）搭配深色舞台切換；`v002` 強化內框紙卡線、單人揭曉強調線與多人置中 `flex-wrap`（5 人不再左偏孤兒）。
- `2026-12-25`｜**R053 分享鍵位置**｜歸類為「成果／互動型」，置於 `.topbar-actions`（桌機顯示圖示＋「分享」、手機顯示 44×44px 圖示），低誤觸且不遮擋主抽獎鍵；補齊 18 語系 `share`/`shareCopied`/`shareTitle`/`shareText`/`shareManual`。
- `2026-12-25`｜**防禦性前端與 `schemaVersion: 1`**｜`sanitizeState`／`sanitizePrefs` 逐欄驗證並無痛遷移無 `schemaVersion` 的 `v001` 舊資料；損毀 JSON 或陣列安全降級；全域 `error`/`unhandledrejection` 顯示可收合 `#errorBanner`（`重新載入` ＋ 兩段確認 `重設設定`）。
- `2026-12-25`｜**微互動與無障礙契約**｜補齊共用 Design Tokens（`--radius: 12px`、`--tap-min: 44px`）、全域 `prefers-reduced-motion: reduce`、所有互動按鈕（含 `.mini-btn`、`.winner-chip-redraw`、`footer a`）拉高至 ≥ 44px；複製改用固定底部 1.8s Toast 不跳寬度；快捷鍵補齊 `?` 開說明、`Esc` 關彈窗、`Ctrl/⌘+S` 下載單檔。
- `2026-12-25`｜**更新保護**｜`site.js` 的 `canApplyUpdate()` 呼叫 `isDrawBusy()`，確保抽獎進行中或已有紀錄時不會自動重載清掉現場狀態。

### 踩坑與解法（防重踩）
- `2026-12-25`｜`loadJSON` 原先 `{ ...fallback, ...parsed }` 遇 `[]`、`null` 或缺欄位陣列會破壞狀態｜改為嚴格 `sanitizeState`／`sanitizePrefs` 驗證並補 `schemaVersion: 1`。
- `2026-12-25`｜`resetPoolBtn` 兩段確認缺自動復原計時器、長按空白鍵 `event.repeat` 連觸、滾動中切換 `prefMode` 可能鎖死按鈕｜補 `resetConfirmTimer`、關閉彈窗自動重置、`event.repeat` 防護、`activeRollMode` 與 `cancelActiveRoll()`。
- `2026-12-25`｜`site.js` `report()` 直接讀 `messages[lang][key]` 若語系鍵異常可能拋錯｜加上 `|| messages.en` 安全降級。
- `2026-12-25`｜Edge `--headless=new --remote-debugging-port=0` 預設輸出管線在 Windows 偶發提前結束｜改用動態閒置埠＋`--disable-features=msEdgeStartupBoost` 輪詢 `/json/version`，並確認 CDP `Escape` 需帶 `windowsVirtualKeyCode: 27`。

## 📥 第四層：近期討論收件區（待壓縮）

- `2026-12-25`：完成 `v002 · Beta`（R2 規範升級 `d6540e5`、R053 分享鍵、Open Graph、WCAG AA 深色對比修正、44px 觸控區、非抖動 Toast、全域錯誤逃生門、`.github/workflows/verify.yml`＋`tools/smoke.mjs`、封存 `history/v001.html`）。
- `2026-12-26`：完成 `v004`（依 `docs/REVIEW.md` 拆出 `#roundDialog` 避免投影露餡並解決儲存分裂、支援 1–50 自訂人數、修正空白鍵焦點陷阱與空畫面雙紅鈕、手機 5 人精簡橫排、公告版分組複製、撤銷這輪兩段確認、R098 Top Layer Toast 與全螢幕純淨舞台）。
