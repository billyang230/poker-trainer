# CLAUDE.md

給 Claude Code（GitHub Action 的 `@claude`）以及手機 Claude App「Code」模式的專案說明。每次合併 PR 時，請更新「目前進度」與「待辦清單」，讓之後的 run 可以單獨接手。

最後更新：2026-12-06（台北時間）

---

## 專案目標

做一個手機友善的網頁德州撲克練習工具，教學由淺入深，讓學習者最後能在 Natural8（N8）的 NL2 6-max 穩定獲利。

第一個可玩版本是規格 L1：6-max 翻前開加注（RFI）範圍練習。課程規格在 `docs/course_spec.md`，範圍在 `content/ranges/ranges.json`。之後依 L2–L9 擴充，不必為了加關去改核心規則（有新規格時只改資料與對應關卡）。

---

## 規則

1. **這是公開倉庫。** 禁止提交金鑰、密碼、token、`.env` 內容、憑證，以及電子郵件、電話等個資。不要把秘密寫進程式、測試、文件或 issue。
2. **合併條件：** 測試（`npm test`）、型別檢查（`npm run typecheck`）、網站建置（`npm run web:build`）與 GitHub Actions CI 全部通過，才可以合併到 `main`。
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
- 下一步請從 GitHub 議題 #1 開始：13×13 矩陣元件，然後 #2 L1 練習與評分，然後 #3 本機進度。一次只做一個 issue。細節見 `docs/roadmap.md`。
- Claude GitHub App 與倉庫秘密 `CLAUDE_CODE_OAUTH_TOKEN` 若尚未設定，`@claude` 不會成功；這兩步只能由浚昇在 GitHub 設定，其他人不能複製秘密值。

---

## 待辦清單（優先順序）

依 `docs/roadmap.md` 與 GitHub 議題，對應規格 L1–L9 與第 7 章驗收：

1. ~~**#1** 13×13 範圍矩陣元件~~（已完成）。
2. **#2** L1 練習與即時評分（第 4 章 L1、§2、§5.1 L1）。這是第一個可玩版本。
3. **#3** 本機進度、通關、錯題與 Leitner 複習（§6.3–6.4、§5.3）。
4. **L2** 3bet 與面對 3bet（第 4 章 L2、§5.1 L2）。
5. **公式與分類單測**（第 7 章第 2–3 項），可與 L4／L5／L6／L8 一併或先做。
6. **L3** 翻牌 c-bet。
7. **L4** 牌面結構。
8. **L5** 底池賠率、勝率、outs、隱含賠率。
9. **L6** 價值／詐唬比例、MDF。
10. **L7** 河牌決策。
11. **L8** 對手類型與剝削。
12. **L9** 資金管理與 tilt。
13. **題庫一致性與講解模板**（第 7 章第 4、6 項）。
14. **§5.4** 結業考、模擬 300 手、NL2 Ready 檢核表。
15. **PWA** 與手機打磨。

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
