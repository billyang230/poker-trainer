# CLAUDE.md

給 Claude Code（GitHub Action 的 `@claude`）以及手機 Claude App「Code」模式的專案說明。每次合併 PR 時，請更新「目前進度」與「待辦清單」，讓之後的 run 可以單獨接手。

最後更新：2026-12-06（台北時間）

---

## 專案目標

做一個手機友善的網頁德州撲克練習工具，教學由淺入深，讓學習者最後能在 Natural8（N8）的 NL2 6-max 穩定獲利。

第一個可玩版本是 6-max 翻前開加注（RFI）範圍練習。課程與範圍以資料檔放在 `content/`，教練 Ace 的規格到達後直接投入，不必改引擎。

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
7. **教練 Ace 的範圍是評分標準。** 已確認的範圍（目前：6-max UTG RFI）只能依他的新規格修改。HJ／CO／BTN／SB 目前是暫定（每個位置比前一個位置放寬一檔），教練規格到達後再替換，並把檔案中的 `provisional` 改為 `false`。沒有規格就不要發明一套當成「已確認答案」。
8. 技術棧與星球傳說對齊：TypeScript、Vite、Vitest、`tsc`，UI 用原生 TypeScript + DOM（不為了新畫面擅自加入 React 等框架，除非先問過）。Node 20（見 `.nvmrc`）。
9. 隨機與模擬都要可注入種子，測試禁止依賴 `Math.random()`。
10. 回覆與文件使用繁體中文。

---

## 目前進度

- 倉庫已建立為公開倉，CI（test／typecheck／build）與 GitHub Pages 工作流程已就位。
- 6-max RFI 範圍資料已放入 `content/ranges/`：UTG 為教練 2026-12-06 確認版；HJ／CO／BTN／SB 為暫定。
- 入口頁只是骨架，**RFI 練習關卡尚未實作**。請從 `docs/roadmap.md` 的 M1 開始（先做 13×13 矩陣元件，再做開關練習與評分，再做本機進度與錯題列表）。一次只做一個 issue。
- Claude GitHub App 與倉庫秘密 `CLAUDE_CODE_OAUTH_TOKEN` 若尚未設定，`@claude` 不會成功；這兩步只能由浚昇在 GitHub 設定，其他人不能複製秘密值。

---

## 待辦清單（優先順序）

1. **M1-1** 13×13 範圍矩陣元件（手機可點），讀取 `content/ranges/`。
2. **M1-2** 翻前 RFI 開關練習：依位置出題、對照參考範圍即時評分與模板解說、通關條件（建議 ≥50 手且正確率 ≥85%）。這是第一個可玩版本。
3. **M1-3** 本機進度（`localStorage`）、通關紀錄、錯題列表、匯出／匯入。
4. **M2-1** 課程與關卡資料格式、解鎖規則。
5. **M2-2** 翻前情境題引擎（面對開牌、3bet、4bet）。
6. **M2-3** 對 3bet／再加注範圍練習（無教練規格時只做格式與空殼，畫面標待規格）。
7. **M3-1** 牌組、可注入種子的洗牌、手牌評價器與固定牌例測試。
8. **M3-2** 權益蒙地卡羅（Web Worker）。
9. **M3-3** 翻後情境題（資料驅動啟發式）。
10. **M4-1** 六人桌遊戲狀態機（盲注、邊池、攤牌）。
11. **M4-2** NL2 機器人：nit、TAG、LAG、calling station、maniac、fish。
12. **M4-3** 模擬牌桌 UI（手機直式）與每手即時評分。
13. **M4-4** 固定種子的大量手牌健全性模擬（完整 10 萬手用 `sim` 指令；CI 可用較少手數）。
14. **M5-1** 弱點統計與複習建議。
15. **M5-2** PWA 可安裝與離線快取課程／範圍。
16. **M5-3** 接入教練完整課程規格（到達後才做）。
17. **M5-4** 手機操作與說明打磨。

詳細驗收條件見 `docs/roadmap.md` 與架構說明 `docs/architecture.md`。

---

## 決策紀錄（含理由）

- **2026-12-06 公開倉庫（方案 A）。** 同一 GitHub 帳號的私有倉 Actions 免費額度已用完（星球傳說），私有倉會互相搶同一池 included compute。公開倉使用標準 GitHub-hosted runners 不計額度（見 [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) 與 [Choosing the runner for a job](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job)）。不要改回私有，也不要為了跑 Actions 去加付款方式。
- **2026-12-06 用 GitHub Pages，不用 Vercel。** 避免再做一次登入或授權，也不開付費方案。Pages 由 Actions 建置 `web/dist` 後部署，網址為 `https://billyang230.github.io/poker-trainer/`。
- **2026-12-06 不上 Supabase／Railway、暫不做雲端同步。** 同樣是為了避免登入授權與金鑰。進度先存在瀏覽器本機。
- **2026-12-06 UTG RFI 採用教練範圍；其他位置暫定。** 教練提供：`77+, A2s-AKs, KQs, KJs, KTs, QJs, JTs, ATo+, KQo`。HJ／CO／BTN／SB 各比前一位置放寬一檔，檔案標 `provisional: true`，等教練規格再替換。BTN／SB 在 NL2 實戰可能更寬，暫定刻意保守。
- **2026-12-06 技術棧對齊星球傳說。** TypeScript + Vite + Vitest + `tsc`，UI 不引入 React，減少新依賴，CI 慣例一致。
- **2026-12-06 本檔的用途。** 讓浚昇在其他助手額度用完時，仍可用手機 Claude App 的 Code，或在 issue／PR 留言 `@claude`，由 Claude 依本檔單獨繼續。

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
