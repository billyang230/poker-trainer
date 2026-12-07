# CLAUDE.md

給 Claude Code（GitHub Action 的 `@claude`）以及手機 Claude App「Code」模式的專案說明。每次合併 PR 時，請更新「目前進度」與「待辦清單」，讓之後的 run 可以單獨接手。

最後更新：2026-12-08（台北時間）

---

## 專案目標

做一個手機友善的網頁德州撲克練習工具，教學由淺入深，讓學習者最後能在 Natural8（N8）的 NL2 6-max 穩定獲利。

第一個可玩版本是規格 L1：6-max 翻前開加注（RFI）範圍練習。課程規格在 `docs/course_spec.md`，範圍在 `content/ranges/ranges.json`。之後依 L2–L9 擴充，不必為了加關去改核心規則（有新規格時只改資料與對應關卡）。

---

## 規則

1. **這是公開倉庫。** 禁止提交金鑰、密碼、token、`.env` 內容、憑證，以及電子郵件、電話等個資。不要把秘密寫進程式、測試、文件或 issue。
2. **合併條件：** 測試（`npm test`）、型別檢查（`npm run typecheck`）、網站建置（`npm run web:build`）與 GitHub Actions CI 全部通過，才可以合併到 `main`。測試、typecheck、build 和 CI 全過就直接合併上線，不用等浚昇回覆。
3. **遊戲程式只由 Claude Code 撰寫**，一次只跑一個 `@claude`。文件、CI、資料檔與骨架可由維護者改。不要同時開兩個會改同一批檔案的 run。
4. **小事自己決定**，並把理由寫在 PR 說明或相關文件（包含本檔的決策紀錄）。
5. **下列事項必須先問浚昇（GitHub：billyang230），不可自行執行：**
   - 改變教學或評分的方向性規則（例如自行改寫教練已確認的範圍、改通關哲學）
   - 花錢、加付款方式、開付費方案
   - 登入或授權任何外部服務
   - 額度或帳務問題（例如改倉庫可見性、加付款來跑 Actions）
6. **不要使用 Vercel、Supabase、Railway，也不要開付費方案。** 部署只用 GitHub Pages（Actions）。需要新的託管或後端時，先問浚昇。
7. **教練 Ace 的課程規格 v1.0（`docs/course_spec.md`）是教學、範圍、評分與通關的唯一標準。** 機器可讀範圍在 `content/ranges/ranges.json`（與第 3 章、第 6.2 節相同）。已確認的範圍只能依教練新規格修改，不要自行改手牌清單或用百分比反推。規格未涵蓋的情境（例如 BB 對 UTG）v1.0 不出題。對規格有疑問時，請向浚昇（GitHub：billyang230）提出，由他轉給教練，不要自己發明答案。
8. 技術棧與星球傳說對齊：TypeScript、Vite、Vitest、`tsc`，UI 用原生 TypeScript + DOM（不為了新畫面擅自加入 React 等框架，除非先問過）。Node 20（見 `.nvmrc`）。
9. 隨機與模擬都要可注入種子，測試禁止依賴 `Math.random()`。
10. 回覆與文件使用繁體中文。

---

## 目前進度

- 倉庫已建立為公開倉，CI（test／typecheck／build）與 GitHub Pages 工作流程已就位。
- **#1 13×13 矩陣元件已完成**：純邏輯在 `src/matrix.ts`（佈局、代碼循環、塗色），DOM 元件在 `web/src/ui/matrix.ts`（觸控滑動連續塗色、每格手牌名＋代碼文字、Okabe–Ito 色盲友善色、紅框錯格／綠框漏標）。網頁可依範圍 id 檢視參考範圍並自由塗色（`web/src/ui/rangeView.ts`）。
- 教練規格 v1.0 已入庫，並已同步教練對四則澄清的修訂版（`docs/course_spec.md`）。`content/ranges/ranges.json` 與教練檔位元組一致、沒有變動。載入驗證（第 7 章第 1 項）與 `RAKE_PCT = 0.05` 已有單測。題庫載入器接受舊寫法 `answer_ref` 作為 `answer.range_ref` 的別名（`src/questions.ts`）。先前暫定分檔已刪除。
- **#2 L1 練習與即時評分已完成（第一個可玩版本）**：
  - `src/l1.ts`：L1-A～E 出題、§2.5 抽樣（`HandSampler`，50/30/20、10 題內不重複）、第 4 章 L1 講解（`reason` 三條規則＋無變數的補充句）、§5.1 通關判定 `checkL1Pass`、「重做同類題」。
  - `src/grading.ts`：§2.2 矩陣評分（`cell_accuracy`、`wrong_cells`、`missed_non_border`、`combo_weighted_error`，逾時算錯）。
  - `src/questions.ts`：題目型別、`resolveAnswer`（有 `range_ref` 一律查表）、`gradeQuestion`、題庫一致性檢查（第 7 章第 4 項）。
  - `src/templates.ts`：講解模板，缺變數丟 `TemplateError`（第 7 章第 6 項）。`src/rng.ts`：可注入種子的亂數。
  - `content/questions/L1.json`：規格第 4 章 L1 的三則範例題（原文抽出），有單測。
  - 網頁 `web/src/ui/l1View.ts`：每題倒數計時、立即對錯＋正確答案＋講解、矩陣錯格紅框／漏標綠框與參考範圍、通關條件面板。**作答紀錄目前只在記憶體**，重新整理會清除。
- **可列印的 6-max 起手牌開牌總表已完成**：主選單「起手牌總表」（`#chart`）。每格標最早可開牌位置（1 UTG、2 HJ、3 CO、4 SB、5 BTN，順序依需求，不是翻前行動順序），資料只來自 `content/ranges/ranges.json` 的 RFI 表。邏輯在 `src/chart.ts`，畫面在 `web/src/ui/chartView.ts`。第一頁以 `@media print`／`@page A4` 排成一張 A4（總表、圖例含各位置開池百分比、下注大小），導覽列列印時隱藏，並有「列印」按鈕。
- **第二頁「範圍表」（`#ranges`）最上方新增 6-max 座位順序圖**（`web/src/ui/seatsView.ts`，資料 `src/seats.ts`，單測 `tests/seats.test.ts`）：座位從按鈕順時針排列 BTN → SB → BB → UTG → HJ → CO；每個座位兩個標籤，藍色「翻前」＝翻前行動順序（UTG 1、HJ 2、CO 3、BTN 4、SB 5、BB 6），金色「翻後」＝翻後行動順序（SB 1、BB 2、UTG 3、HJ 4、CO 5、BTN 6），依規格 §0.1。BTN 上方有白色 D 莊家按鈕。參考範圍矩陣、練習塗色與範圍資料都沒有改動。
- 下一步：#3 本機進度（localStorage、§6.3–6.4、Leitner、匯出入）。之後依 `docs/roadmap.md`。
- **待教練確認（已在 PR 說明列出，請浚昇轉達）**：見決策紀錄 2026-12-06「L1 實作的小決定」。
- Claude GitHub App 與倉庫秘密 `CLAUDE_CODE_OAUTH_TOKEN` 若尚未設定，`@claude` 不會成功；這兩步只能由浚昇在 GitHub 設定，其他人不能複製秘密值。

---

## 待辦清單（優先順序）

依 `docs/roadmap.md` 與 GitHub 議題，對應規格 L1–L9 與第 7 章驗收：

1. ~~**#1** 13×13 範圍矩陣元件~~（已完成）。
2. ~~**#2** L1 練習與即時評分~~（已完成）。
3. ~~**可列印 6-max 起手牌開牌總表**~~（已完成；主選單「起手牌總表」／`#chart`）。
4. **#3** 本機進度、通關、錯題與 Leitner 複習（§6.3–6.4、§5.3）。
5. **L2** 3bet 與面對 3bet（第 4 章 L2、§5.1 L2）。
6. **公式與分類單測**（第 7 章第 2–3 項），可與 L4／L5／L6／L8 一併或先做。
7. **L3** 翻牌 c-bet。
8. **L4** 牌面結構。
9. **L5** 底池賠率、勝率、outs、隱含賠率。
10. **L6** 價值／詐唬比例、MDF。
11. **L7** 河牌決策。
12. **L8** 對手類型與剝削。
13. **L9** 資金管理與 tilt。
14. **題庫一致性與講解模板**（第 7 章第 4、6 項）。
15. **§5.4** 結業考、模擬 300 手、NL2 Ready 檢核表。
16. **PWA** 與手機打磨。

詳細驗收條件見各 issue、`docs/roadmap.md` 與 `docs/course_spec.md`。

---

## 決策紀錄（含理由）

- **2026-12-06 公開倉庫（方案 A）。** 同一 GitHub 帳號的私有倉 Actions 免費額度已用完（星球傳說），私有倉會互相搶同一池 included compute。公開倉使用標準 GitHub-hosted runners 不計額度（見 [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) 與 [Choosing the runner for a job](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job)）。不要改回私有，也不要為了跑 Actions 去加付款方式。
- **2026-12-06 用 GitHub Pages，不用 Vercel。** 避免再做一次登入或授權，也不開付費方案。Pages 由 Actions 建置 `web/dist` 後部署，網址為 `https://billyang230.github.io/poker-trainer/`。
- **2026-12-06 不上 Supabase／Railway、暫不做雲端同步。** 同樣是為了避免登入授權與金鑰。進度先存在瀏覽器本機。
- **2026-12-06 UTG RFI 先採用教練當時提供的清單；其他位置曾為暫定。** 已被下一則取代。
- **2026-12-06 教練規格 v1.0 到達，成為唯一標準。** 收到 `docs/course_spec.md` 與 `content/ranges/ranges.json`。UTG 維持 176 組合（13.3%），與先前教練清單相同。HJ／CO／BTN／SB 改用教練表（16.4%／26.7%／42.1%／38.2%），並新增 BB vs BTN、面對 3bet／4bet 等表。包含關係為 `UTG ⊂ HJ ⊂ CO ⊂ BTN` 且 `SB ⊂ BTN`（SB 不是比 BTN 更寬）。抽水常數 `RAKE_PCT = 0.05`。範圍之後只依教練規格更新。
- **2026-12-06 技術棧對齊星球傳說。** TypeScript + Vite + Vitest + `tsc`，UI 不引入 React，減少新依賴，CI 慣例一致。
- **2026-12-06 本檔的用途。** 讓浚昇在其他助手額度用完時，仍可用手機 Claude App 的 Code，或在 issue／PR 留言 `@claude`，由 Claude 依本檔單獨繼續。
- **2026-12-06 教練回覆規格四則澄清（已同步修訂版規格）。** （1）正式欄位統一為 `answer.range_ref`，`answer_ref` 是舊寫法；載入器把舊寫法當別名，新題庫一律寫 `range_ref`。（2）第 3.3 節重複的空標題已刪除。（3）以 `ranges.json` 為準；§6.2 已補上頂層 `matrix_layout` 與各範圍 `total_pct`（非 F 動作百分比總和），並註明僅示意。倉庫中的 `ranges.json` 與教練檔位元組相同、沒有改動。（4）格子代碼為六碼：`R`、`C`、`3`、`4`、`5`、`F`（`5`＝5bet／全下，用於 `vs_4bet`），以 §0.2 為準。先前實作（當同義、兩種結構都接受、照六碼）已獲教練確認正確。
- **2026-12-06 L1 實作的小決定（#1、#2）。**（1）L1-E 的 ISO 選項文字照題型表寫「ISO（4bb）」；但教學要點寫「4bb + 每位 limper 1bb」（一位 limper 會是 5bb），兩處不一致，待教練確認。（2）L1-E 只出 HJ／CO／BTN；「SB/BB 同理，可用 BTN 範圍」有兩種讀法，且 BB 面對 limp 可免費過牌、棄牌不合理，先不出題，待教練確認。（3）L1-E 加了「跟著 limp」干擾選項（規格：limp/call 永遠不是正確答案），選它會附上 limp 註記。（4）`reason` 三條規則都不符（例如範圍內的核心牌、範圍外的邊緣牌）時，補一句不含變數的說明，避免講解空白。新增層 `added_layer_desc` 用查表算出的新增手牌清單（超過 12 手只列前 12 手）。（5）L1-D 題庫依 §0.1 行動順序與 L1 答案鍵出 10 題。（6）通關③「L1-A 平均 ≤ 6 秒」取 L1-A／E 近 50 題視窗內的 L1-A 題，逾時以 8 秒計；②「連續 2 次」取各位置最近幾次矩陣題的連續通過數。（7）§2.5「10 題內不重複」以手牌為單位、跨位置共用。（8）程式產生的題目 id 用 `L1-A-UTG-KQo` 這種可讀格式，方便「近 50 題至少 40 題不同」計算。
- **2026-12-08 座位順序圖同時標翻前與翻後行動順序。** 浚昇說「從按鈕開始順時針、標行動順序 1–6」，但順時針座位排列（BTN、SB、BB、UTG、HJ、CO）與 §0.1 的翻前行動順序（UTG、HJ、CO、BTN、SB、BB）不同。為避免混淆，圖上不另編一套順時針序號，而是每個座位同時放「翻前」「翻後」兩個行動順序標籤，並在圖說寫明座位是從按鈕順時針排列、順時針排列不是行動順序。
- **2026-12-07 可列印 6-max 起手牌開牌總表。** 浚昇要求加一頁以 ranges.json 為準的總表，格內標最早可開牌位置，編號順序為 UTG、HJ、CO、SB、BTN（SB＝4、BTN＝5）。顏色五個色相由深到淺，黑白列印可依數字與深淺分辨。下注大小只引用課程規格第 0 章，不另訂範圍。第一頁對準一張 A4。同時把「測試、typecheck、build 和 CI 全過就直接合併上線，不用等浚昇回覆」寫進本檔第 2 條。
- **2026-12-07 底色從牌桌綠改成深藍灰。** 浚昇要求換掉綠色底。`web/src/style.css` 的背景、卡片、按鈕、棄牌格（`--code-F`）與 `web/index.html` 的 `theme-color` 改成中性深藍灰（`--bg #12161d`、`--card #1c2330`）。Okabe–Ito 動作色（含跟注 `--code-C` 綠）與答對／答錯的回饋色是語意色，保留不動。

---

## 常用指令

```bash
npm test
npm run typecheck
npm run web:dev      # 本機預覽
npm run web:build
npm run web:preview
```

合併前至少跑前兩項與 `web:build`。CI 會再跑一次。
