# stage-draw（舞台抽獎）

純靜態、零廣告、純離線的投影大螢幕抽獎器，沿用同層 `../webapp-kit` 共用規範。

## 開工與收尾順序
- 先讀共用規範（`../webapp-kit/AGENTS.md`）與 `node tools/audit.mjs changes stage-draw`，無法存取時改讀 `docs/WEBAPP-RULES.md`。
- 本專案固定先讀：`README.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md`（**必先完整讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）→ `docs/RIGHTS.md`。
- 討論拍板、技術取捨、踩坑或換題時依共用庫 `docs/KNOWLEDGE.md` 追加記錄；使用者說「`收尾`」時依標準收尾 SOP 更新交接與知識庫、盤點工作區並釋鎖。

## 產品原則與範圍
- **實體隱喻**：壓克力摸彩箱 + 揭曉紙卡，無印極簡風、低心智負擔。
- **目標裝置**：一般全裝置工具（手機／平板直向優先設計，電腦與平板橫向投影同步優化為舞台介面）。
- **目前階段（`v002 · Beta`）**：主舞台介面以繁體中文為主；`?` 說明之更新/安裝、歷史版本、R053 分享與 `tools/directory-names.json` 已支援 18 語系。完整 18 語系主舞台 UI 翻譯留待轉正前補齊。
- **刻意省略**：登入／雲端同步、機率權重黑箱、3D 轉盤／BGM、Excel `.xlsx` 解析依賴、URL 帶入個資名單與 Siri 語音捷徑。
- **防休眠規則**：嚴禁使用無聲音訊防休眠；Web Audio 僅於使用者開啟提示音效或試聽時播放短促回饋音。

## 常用指令
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node tools/preview.mjs
```
