# Poker Trainer 架構與技術規劃

文件日期：2026-12-06（台北時間，Asia/Taipei）
狀態：已選定方案 A（公開儲存庫 `billyang230/poker-trainer`），以 GitHub Pages 部署，不使用 Vercel／Supabase／Railway 或任何付費方案。

本專案是手機友善的網頁德州撲克練習工具。目標是由淺入深的教學與反覆練習，讓學習者最後能在 Natural8（N8）的 NL2 6-max 穩定獲利。**教學、範圍、評分與通關以 `docs/course_spec.md`（教練規格 v1.0）為準**；機器可讀範圍在 `content/ranges/ranges.json`。

---

## 1. 技術棧

沿用星球傳說（`billyang230/planet-legend`）已驗證的組合，降低工具切換成本，並讓 Claude Code 在兩個專案之間沿用同一套指令。

| 層級 | 選擇 | 說明 |
| --- | --- | --- |
| 語言 | TypeScript 5.5、Node 20（`.nvmrc`） | `strict`、`noUncheckedIndexedAccess` |
| 打包 | Vite 5（`web/` 為 root） | 純靜態產物；`base: './'`，可用相對路徑掛在 GitHub Pages 子路徑 |
| UI | 原生 TypeScript + DOM，不引入 React／Vue | 與星球傳說相同，依賴少、手機載入快。矩陣與牌桌以元件函式組成，不必上框架 |
| 測試 | Vitest 2、測試環境 `node` | 單測檔在 `tests/**/*.test.ts`；模擬類測試可另用 `vitest.sim.config.ts` |
| 型別檢查 | `tsc --noEmit`（根目錄與 `web/`） | CI 獨立 job，不跟測試綁在一起 |
| 儲存 | 先本機：`localStorage`，資料變大再上 IndexedDB | 尚未做帳號同步；之後若要同步，必須先請負責人授權，且不可把金鑰寫進倉庫 |
| 離線／安裝 | PWA（M5）：Web App Manifest + Service Worker | 快取課程與範圍檔，讓手機可加到主畫面 |
| 權益計算 | 蒙地卡羅，放在 Web Worker | 主執行緒不卡住點擊與動畫 |
| 部署 | GitHub Pages，由 Actions 工作流程建置並發布 | 標準 `ubuntu-latest` runner；公開倉的標準 runner 不計入帳號分鐘數（見第 8 節） |
| 開發方式 | 遊戲程式只由 Claude Code（`@claude`）撰寫，一次一個 run | 文件、CI、資料檔與骨架可由維護者提交。測試、`tsc`、build、CI 全綠才合併 |

刻意不做的事：

- 不上 Vercel、Supabase、Railway，也不開付費方案。
- 第一版沒有後端、沒有帳號系統、沒有真實金錢或支付。
- 不把金鑰、密碼、個資（真實姓名以外的個資、電子郵件、電話）寫進公開倉庫。

---

## 2. 模組配置

```
poker-trainer/
  CLAUDE.md                 給 Claude Code／手機 Claude App 的專案說明（每個合併的 PR 都要更新進度）
  docs/architecture.md      本文件
  docs/roadmap.md           里程碑與議題清單
  content/
    ranges/                 13×13 範圍矩陣（JSON）
    lessons/                課程與關卡（JSON／Markdown，待教練規格）
    scenarios/              翻前／翻後情境題（待教練規格）
  src/
    engine/                 牌張、牌組、手牌評價、桌面狀態機、邊池
    ranges.ts               範圍檔的型別、正規化、查詢
    trainer/                關卡、解鎖、評分、錯題本、進度
    bots/                   NL2 玩家類型與決策規則
    equity/                 蒙地卡羅（也可被 Worker 引用）
    storage/                localStorage／IndexedDB 封裝
  web/
    index.html
    public/                 含 `.nojekyll`、之後放 manifest 與圖示
    src/main.ts             UI 入口
    src/ui/                 矩陣、題目、牌桌、進度畫面（手機直式優先）
    src/workers/equity.ts   權益 Worker
  tests/                    單測與固定種子模擬
  sim/                      長跑模擬腳本（例如十萬手牌桌）
  .github/workflows/
    ci.yml                  test + typecheck + web:build
    pages.yml               推到 main 後部署 GitHub Pages
    claude.yml              Claude Code Action（與星球傳說相同）
```

職責邊界：

- **engine**：只處理撲克規則。不讀課程、不打分數、不碰 DOM。牌組、洗牌（可注入種子）、位置與行動順序、下注合法性、邊池、攤牌比較都在這裡。
- **ranges / trainer**：讀 `content/` 資料、出題、對照參考答案打分、解鎖下一關、寫進度與錯題。
- **bots**：輸入公開資訊與自己的參數（VPIP／PFR／侵略頻率等），輸出一個合法動作。不直接改 UI。
- **equity**：給定已知牌與對手範圍（或隨機手牌），輸出勝率／平局率；在 Worker 內跑。
- **ui**：只負責呈現與手勢。手機優先：大點擊區、13×13 矩陣可橫向捲動或縮放，牌桌採直式六人座。
- **storage**：進度、錯題、設定的讀寫。第一版用 `localStorage`；單筆結構要能版本化，方便之後搬到 IndexedDB。

---

## 3. 資料格式

課程與範圍都是資料，不是寫死在程式裡。範圍與關卡以 `docs/course_spec.md` 與 `content/ranges/ranges.json` 為準；引擎與評分器維持穩定。沒有教練新規格，不得改已確認的手牌清單。

### 3.1 範圍矩陣（`content/ranges/ranges.json`）

結構與代碼以課程規格 **§6.2、§0.2、第 3 章** 為準，不要用本節舊草稿覆寫該檔。載入與驗證在 `src/ranges.ts`，抽水常數在 `src/constants.ts`（`RAKE_PCT = 0.05`）。

- 頂層：`version`、`rank_order`（必須是 `AKQJT98765432`）、可選的 `matrix_layout`、`ranges`。
- 每個範圍：`desc`、`actions`（代碼 → 手牌清單）、`combos`、`pct`、可選 `total_pct`、`matrix`（13×13，共 169 格）、`borderline`。
- 格子代碼：`R` 開池加注、`3` 3bet、`4` 4bet、`5` 5bet（全下）、`C` 跟注、`F` 棄牌。一個手牌恰好一個代碼。
- 佈局：`i == j` 對子，`i < j` 同花（右上），`i > j` 不同花（左下）。
- 已入庫的範圍 id：`RFI_UTG`、`RFI_HJ`、`RFI_CO`、`RFI_BTN`、`RFI_SB`、`BB_vs_BTN`、`SB_vs_BTN_3bet`、`BTN_vs_CO_open`、`UTG_vs_3bet`、`CO_vs_BTN_3bet`、`BTN_vs_BB_3bet`、`vs_4bet`。
- 包含關係：`RFI_UTG ⊂ RFI_HJ ⊂ RFI_CO ⊂ RFI_BTN`，且 `RFI_SB ⊂ RFI_BTN`。
- 實際頻率（第 3.1 表）：UTG 13.3%、HJ 16.4%、CO 26.7%、BTN 42.1%、SB 38.2%。不得用名目百分比反推手牌。
- 先前暫定分檔已刪除。規格未提供的情境（例如 BB 對 UTG）不要自造範圍。

### 3.2 課程與關卡（`content/lessons/`，M2 起）

```ts
interface Lesson {
  id: string;
  title: string;
  order: number;
  markdownBody?: string;      // 可另存 .md，這裡放相對路徑
  unlockAfter?: string[];     // 必須先通關的 lesson id
  pass: {
    minAccuracy: number;      // 例如 0.85
    minHands: number;         // 例如 50
    allowReviewMistakes?: boolean;
  };
  drills: Array<{
    kind: "range-matrix" | "scenario-quiz" | "table-hand";
    rangeId?: string;
    scenarioSetId?: string;
    positions?: Position[];
  }>;
}
```

關卡解鎖只看本機進度。沒有伺服器裁判。

### 3.3 情境題（`content/scenarios/`，M2–M3）

```ts
interface ScenarioQuestion {
  id: string;
  street: "preflop" | "flop" | "turn" | "river";
  tableSize: 6;
  heroPosition: Position;
  stacksBb: number;           // 有效碼量，NL2 預設 100bb
  board?: string[];           // 例如 ["Ah", "7d", "2c"]
  heroCards: string[];        // ["Ks", "Kh"]
  actionToHero: string;       // 人類可讀行動序列，另可附結構化 pot／history
  choices: Array<{ id: string; label: string; legal: boolean }>;
  correct: string[];          // 允許一個以上「可接受」答案
  explanation: string;
  tags: string[];             // 例如 "rfi", "vs-3bet", "cbet", "missed-cbet"
  source: string;
  provisional: boolean;
}
```

### 3.4 手牌紀錄與錯題（本機）

```ts
interface HandHistory {
  id: string;
  playedAt: string;           // ISO 8601
  mode: "drill" | "scenario" | "table";
  street: "preflop" | "flop" | "turn" | "river";
  position: Position;
  heroHand: string;           // 正規化 "AKo" 或具體花色
  board?: string[];
  decision: string;
  correct: string[];
  grade: "correct" | "acceptable" | "wrong";
  tags: string[];
  explanation?: string;
}

interface MistakeRecord {
  id: string;
  handHistoryId: string;
  tags: string[];
  resolved: boolean;          // 之後在錯題本答對可標已消化
  createdAt: string;
}

interface ProgressSnapshot {
  version: 1;
  passedLessons: string[];
  stats: Record<string, { attempts: number; correct: number }>; // 依 position／tag
  updatedAt: string;
}
```

匯出／匯入用一份 JSON，方便換手機時手動帶走。雲端同步不做，除非負責人同意並親自完成授權。

---

## 4. 評分方式

第一版以規則對照為主，不呼叫外部求解器、不把 GTO 解寫死在程式裡。

1. **翻前範圍題**：依規格 §2 與第 4 章，把學習者的選擇與 `ranges.json` 對照（單手查 `actions`／矩陣比對整張）。解說用該關講解模板填空。矩陣題通過條件見 §2.2（錯誤格 ≤ 3 且全為邊緣格）。
2. **情境題**：對照 `correct[]`。可接受的次佳答案標 `acceptable`（算過關但記入複習）。解說文字來自題目資料，不由模型現場編造。
3. **模擬牌桌的每個決策**：用當下街的參考範圍或啟發式規則打分（例如開牌範圍、面對加注的持續範圍、延續下注的授權條件）。權益數字只作為解說輔助，例如「你在這張公共牌對這個範圍大約有 35% 權益」，不單獨當對錯標準。
4. **權益**：蒙地卡羅在 Web Worker 進行。固定種子時測試必須可重現；正式練習可用非決定性種子。迭代次數預設約 2 萬–5 萬，以手機在數百毫秒內出數為準，可在設定調高。
5. **通關**：達到該關 `pass.minAccuracy` 與 `pass.minHands`。錯題本重練不自動改寫原關成績，但可計入「已消化」。

還沒有教練規格的題目，不得假裝成已確認的標準答案。

---

## 5. 機器人模型（M4）

目標是模仿 NL2 6-max 常見對手，不是高階 GTO。規則與統計參數驅動，便於測試與調整。

| 類型 | 大約 VPIP／PFR | 行為摘要 |
| --- | --- | --- |
| nit | 12／9 | 很少入池，入池幾乎是加注；輕易棄掉邊緣牌 |
| TAG | 22／18 | 位置分明，翻前接近「緊凶」；翻後延續下注規律 |
| LAG | 32／25 | 開得寬、有 3bet 壓制；會用位置偷底池 |
| calling station | 40／8 | 常跟注、少加注、少棄牌；價值要下重 |
| maniac | 55／40 | 頻繁加注與虛張；方差大 |
| fish | 45／12 | 範圍散、尺寸不規律、喜歡看翻牌 |

每個機器人公開：

- `vpip`、`pfr`、`aggFreq`（翻後侵略頻率）、`foldToCbet`、`threeBet`、`steal`、`sizeMix`（常見尺寸：2.2bb 開、3bet 到 8–10bb 等，貼近 NL2）。
- 決策流程：先看合法動作 → 用位置與手牌落在哪一條範圍（開牌、防衛、3bet）→ 再依機率表抽一個動作與尺寸。機率表必須用種子隨機數，測試才能重現。
- 健全性（見第 6 節）：十萬手固定種子模擬後，觀察到的 VPIP／PFR 應落在設定值附近（建議容忍 ±3 個百分點，極端類型可放寬），且不可出現非法動作或死鎖。

學習者可選「六人桌全是某類型」或「混合桌」。預設混合桌比較像 NL2。

---

## 6. 測試

指令與星球傳說對齊：`npm test`（vitest run）、`npm run typecheck`、`npm run web:build`。模擬另開 `npm run sim:table`（M4 再加）。

建議的測試層：

- **範圍資料**：UTG 含 `AA`、`77`、`A2s`、`ATo`、`KQo`；不含 `66`、`A9o`、`22`。HJ 含 UTG 全部再加上 `66` 等一檔。每個 `comboCount` 必須等於依手牌型別加總的組合數。
- **正規化**：`kao`、`AKs`、`KAo` 都變成同一把 `AKo`／`AKs`。
- **engine（M3 起）**：五張／七張牌型比較的固定牌例（皇家同花順、同花順、四條、葫蘆、同花、順子、三條、兩對、一對、高牌與踢腳）。邊池與全下分池的小型案例。
- **權益（M3 起）**：固定種子下，已知牌例（例如 AK vs 22 翻前）的勝率落在可接受區間；同一種子兩次結果相同。
- **評分**：故意答錯與答對的題目，檢查 `grade` 與錯題是否入帳。
- **機器人健全性（M4）**：`sim/table-100k.ts`，固定種子打約 10 萬手（可在 CI 用較少手數、在 `sim` 工作用滿手數）。斷言：無非法動作、無無窮迴圈、每位機器人 VPIP／PFR 接近設定、底池在攤牌或棄牌後歸零。
- **決定性**：凡是模擬與洗牌都注入 `seededRng`。禁止在測試裡用 `Math.random()`。

測試變多、單 job 接近 10 分鐘時，再把 vitest 拆成與星球傳說相同的 `--shard` 矩陣；骨架階段先單一分片即可。

---

## 7. CI

`.github/workflows/ci.yml` 在 `pull_request` 與 `push` 到 `main` 時執行，權限只有 `contents: read`：

1. `test`：`npx vitest run`（之後可改成四個 shard）
2. `typecheck`：`npm run typecheck`
3. `build`：`npm run web:build`

Node 版本讀 `.nvmrc`，安裝用 `npm ci`。不在 CI 登入任何外部雲端。公開倉庫使用標準 `ubuntu-latest`，不使用 larger runners（公開倉的 larger runners 仍會計費）。

合併規則：測試、`tsc`、build 與 CI 全綠才合併。小事由實作者自行決定，並把理由寫進文件或 PR 說明。方向性規則、花錢、登入授權、額度問題，要先問負責人。

---

## 8. 部署與倉庫方案

### 8.1 部署：GitHub Pages（Actions）

- 工作流程 `.github/workflows/pages.yml`：在 `main` 通過建置後，把 `web/dist` 上傳並部署。
- 以 API 將 Pages 設成 `build_type=workflow`（GitHub Actions），不必再掛 Vercel。
- 網站網址預期為 `https://billyang230.github.io/poker-trainer/`。
- 不設定自訂網域，不需要額外登入。

### 8.2 方案比較（已選定 A）

**方案 A：新建公開倉庫（已採用，2026-12-06）**

- GitHub 官方文件寫明：公開倉庫使用**標準** GitHub-hosted runners 是免費且不限分鐘數，也不會扣帳號的 included compute。
  - [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)：「The following usage remains free independently and does not reduce the included compute usage: Standard GitHub-hosted runners in public repositories。」同一頁也寫 larger runners 在公開倉庫仍會計費；GitHub Pages 與 Dependabot 的標準 runner 同樣免費。
  - [Choosing the runner for a job](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job)：「Use of the standard GitHub-hosted runners is free and unlimited on public repositories。」
- 取捨：原始碼公開。本專案沒有真實金錢、沒有玩家個資後端、沒有必須藏起來的演算法金鑰。倉庫秘密（例如 Claude Code 的 OAuth token）仍由 GitHub Secrets 保存，不會出現在程式碼裡；但**新增秘密、以及把 Claude GitHub App 裝到這個新倉庫，必須由負責人親自操作**，他人不能複製秘密值。
- 優點：不必等到私有倉額度重置，Claude Code 與 CI 可以立刻跑；與星球傳說的私有額度互不佔用。

**方案 B：新建私有倉庫，等到額度重置**

- 私有倉庫的標準 runners 會跟同一 GitHub 帳號底下其他私有倉共用 included compute。文件改以金額計算（Free 方案每月 $12 USD，Pro $18 USD）。以標準 Linux 約 $0.006 USD／分鐘估算，Free 大約等於過去常說的每月 2,000 分鐘。
- 星球傳說（私有倉）已用盡目前週期的免費額度，重置最可能是 2027-01-01 00:00 UTC（台北時間 08:00），但無法在缺少 billing 權限時確認。若撲克也開私有倉，恢復後會跟星球傳說搶同一池子，兩邊的 Claude run 與 CI 都可能再次卡住。
- 因此不採用 B。

### 8.3 公開倉庫必須遵守

- 不提交金鑰、密碼、`.env`、token、憑證。
- 不提交電子郵件、電話、或其他個資。Git 作者使用 GitHub 提供的 noreply 信箱。
- `CLAUDE.md` 與工作流程只引用 `${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}` 這個名稱，絕不寫入值。

---

## 9. 里程碑（M0–M5）與議題切割

每則議題都應小到 Claude Code 一次 run 可以完成，並附驗收條件。完整清單與優先順序見 `docs/roadmap.md`。摘要：

- **M0 骨架**：套件、CI、Pages、文件、範圍資料檔、空的網頁入口。本階段由維護者提交，不經 Claude。
- **L1 第一個可玩版本**：依 `docs/course_spec.md` 第 4 章 L1 與第 5.1 節，做 6-max RFI 練習、矩陣評分與通關。
- **L2**：3bet 與面對 3bet（第 4 章 L2）。其後依 L3–L9 與第 7 章驗收清單推進，見 `docs/roadmap.md`。
- **M3 翻後基礎**：手牌評價器、權益 Worker、翻後情境題。
- **M4 模擬牌桌**：六人桌狀態機、六種 NL2 機器人、即時評分、十萬手健全性模擬。
- **M5 打磨**：弱點統計、PWA、對 3bet 範圍練習、接入教練完整課程規格。

教練課程規格到達後，插入對應的資料檔議題，不必重寫引擎。
