# shop-space-simulator — 開店空間模擬器

3D 排店面 → 檢查走道與動線 → 模擬尖峰來客 → 方案比較與報告。純靜態，推到 `master` 由 GitHub Actions 部署。

## 架構
- `engine.js`（`window.SSS`，node 可 require）：家具目錄 `CAT`、範例 `PRE`、`analyze()` 檢查、`simulate()`／`simStats()` 來客模擬、`heat()` 人流熱度、`clean()` 備份清理。單位公尺；x 由左到右、z 由後牆到門口，門在 z=D；r 為 45 的倍數。
- `scene.js`（`window.SCN`）：Three.js 場景。家具用程式建模（`BUILD`），沒有外部模型檔，所以 `file://` 也能開。只負責畫，透過 callback 和 `app.js` 溝通。
- `app.js`：介面、復原、播放、報告、五件套。
- `lib/three.bundle.js`：three r187 打包（只含 `tools/three_entry.js` 列的類別）。重新打包：`npx esbuild tools/three_entry.js --bundle --minify --format=iife --global-name=THREE --outfile=lib/three.bundle.js`。新增 THREE 類別要先加進 entry。

## 計算重點
- 桌子占地＝椅子拉開坐下後的範圍。
- 最窄走道：0.05 公尺格點上算離障礙物距離，再用「最寬路徑」求門口到每件家具的瓶頸寬度；家具旁 0.6 公尺內就算到達，所以上限顯示 120 公分。
- 門檻在 `LIM` 與 `analyze()`，是自訂經驗值，畫面與手冊都要寫明「不是法規」。
- 模擬沒有算擁擠延誤、出餐速度、外帶，文案不可宣稱有。

## localStorage（前綴 `shopspace.`）
github.io 所有工具共用同一個 localStorage，前綴不可和其他工具重複（`sss.` 是 shop-site-selector 的；v1 誤用過，`app.js` 開頭有搬移程式）。

`state`、`plans`（最多 6）、`warnSeen`、`fsize`、`fold`、`marquee`。備份 JSON `app:'shop-space-simulator'`。

## 標準五件套
跑馬燈（每秒 90px、最短 10 秒）、⚙ 設定、首訪警語、`manual.html`、PWA＋訪客計數（`m255525.shopspacesimulator`）。
另有必備的**意見回饋**：`feedback.js` 右下角浮動按鈕（`data-tool="shop-space-simulator" data-compact="m"`），頁尾與 ⚙ 設定也有入口；正本在 `小工具/feedback-box/feedback.js`，不要在這裡改。改版要把 `service-worker.js` 的 `CACHE_NAME` 尾數 +1。

## 測試
`node tools/test_engine.mjs`；`python3 tools/e2e.py [截圖資料夾]`（Playwright＋軟體 WebGL）。
