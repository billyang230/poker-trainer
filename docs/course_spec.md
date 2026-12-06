<!-- 倉庫註記（2026-12-06）：本檔為教練 Ace 的課程規格原文，放入公開倉庫 docs/course_spec.md。
機器可讀範圍在 content/ranges/ranges.json（與第 3 章、第 6.2 節相同；以 ranges.json 為準，§6.2 僅示意）。
原文提到的 `/workspace/poker/ranges.json` 是產出時的本機路徑，實作請改讀本倉庫的範圍檔。
正式欄位為 `answer.range_ref`；舊寫法 `answer_ref` 由載入器當別名接受，新題庫一律寫 range_ref。
除本註記外，不改動原文。 -->

# Texas Hold'em NL2 練習遊戲 — 課程規格書（course_spec）

> 版本：v1.0　日期：2026-12-06　語言：繁體中文（zh-TW）
> 讀者：開發 AI（Claude Code）。本文件是「可直接實作」的規格：所有範圍表、答案鍵、公式、容許誤差、通關門檻都已明確寫出，**不需要再猜**。
> 配套機器可讀檔：`/workspace/poker/ranges.json`（與本文第 3 章的矩陣、手牌清單完全一致，由同一程式產生並驗證）。

## 0. 目標與全域假設

| 項目 | 設定 |
|---|---|
| 學習者目標 | 在 Natural8（N8）NL2 6-max 現金桌穩定獲利 |
| 桌型 | 6 人桌（6-max），每人 100bb（NL2 = 1bb 為 $0.02，100bb = $2 = 1 個 buy-in，簡稱 BI） |
| 對手群體 | 以鬆被動（loose-passive）與跟注站（calling station）為主；偶有 nit、TAG、LAG、maniac |
| 抽水（rake） | **假設**約 5%、有上限、「沒翻牌不抽水」。實際數值以 N8 現況為準，程式以常數 `RAKE_PCT=0.05` 保留可調。抽水效果：邊緣牌要更緊、不要 limp、OOP 少打薄牌 |
| 策略風格 | 「標準簡化 NL2 策略」：以**純策略、可背誦**的範圍與規則為主，不做 solver 混合頻率。打法偏向剝削：對跟注站價值下注更薄更大、少詐唬 |
| 開局尺寸（預設） | 非 SB 位置開池 2.5bb；SB 開池 3bb；每位 limper 另加 1bb 做 iso-raise |
| 3bet 尺寸 | IP（有位置）= 對手開池的 3 倍（例：2.5bb → 7.5bb）；OOP（BB/SB）= 4 倍（2.5bb → 10bb；SB 對 BTN 也用 10bb） |
| 4bet 尺寸 | IP 約 22bb；OOP 約 24bb；5bet = 全下 |

### 0.1 牌與位置表示法（全文件通用）

- 排名順序（矩陣的列與欄）：`A K Q J T 9 8 7 6 5 4 3 2`。
- 手牌代碼：對子 `AA`、同花 `AKs`、不同花 `AKo`；高牌寫在前（`KQs`，不寫 `QKs`）。
- 組合數：對子 6、同花 4、不同花 12；總計 1326。**百分比 = 組合數 ÷ 1326**。
- 位置（翻前行動順序）：`UTG → HJ → CO → BTN → SB → BB`。翻後順序：`SB → BB → UTG → HJ → CO → BTN`（BTN 最後行動，位置最好）。
- 7 人以上桌才有 MP（本遊戲只做 6-max，不出 MP 題）。
- RFI（Raise First In）= 前面所有人都棄牌時，自己是第一個入池者，只能「加注」或「棄牌」，**不 limp**。

### 0.2 矩陣格式規範（13×13）

- 第 i 列、第 j 欄（皆從 0 起算，順序為 A..2）：
  - `i == j`：對子（對角線），例 (0,0)=`AA`。
  - `i < j`：**同花**（右上三角），手牌 = `rank[i] + rank[j] + "s"`，例 (0,1)=`AKs`。
  - `i > j`：**不同花**（左下三角），手牌 = `rank[j] + rank[i] + "o"`，例 (1,0)=`AKo`。
- 格子代碼（action code）：

| 代碼 | 意義 |
|---|---|
| `R` | 加注（RFI 開池） |
| `3` | 3bet |
| `4` | 4bet |
| `5` | 5bet（全下） |
| `C` | 跟注（call） |
| `F` | 棄牌（fold） |

- 一個範圍檔內，每個手牌恰好一個代碼（純策略，不重疊）。未列出者為 `F`。
- 「邊緣格（borderline）」定義（供出題抽樣與評分用）：矩陣中任一格，只要其上、下、左、右四個相鄰格（不跨越矩陣邊界）中至少一個的代碼與自己不同，即為邊緣格。程式需在載入 ranges 時自動計算（`ranges.json` 內也附有 `borderline` 清單）。
- 本檔所有範圍均是**固定手牌清單**。**不得**由「百分比」反推手牌；題目答案一律查表。

## 1. 課程總覽

| 關卡 | 主題 | 主要題型 | 通關（見第 5 章） |
|---|---|---|---|
| L1 | 起手牌與位置（RFI） | 單手判斷、矩陣點選、位置排序 | 近 50 題 ≥95%，且 5 個位置矩陣各 ≥98% 格正確 |
| L2 | 3bet 與面對 3bet | 情境選擇、尺寸數值、矩陣點選 | 近 50 題 ≥90% |
| L3 | 翻牌 c-bet（單挑、單次加注底池） | 情境選擇（bet33/bet66/check） | 近 50 題 ≥90% |
| L4 | 牌面結構 | 分類、範圍優勢 | 近 50 題 ≥90% |
| L5 | 底池賠率、勝率、outs、2 與 4 法則、隱含賠率 | 數值輸入、決策 | 近 50 題 ≥90% |
| L6 | 價值/詐唬比例、MDF | 數值輸入、情境選擇 | 近 50 題 ≥90% |
| L7 | 河牌決策 | 薄價值、抓詐唬、阻擋牌 | 近 50 題 ≥90% |
| L8 | NL2 對手類型與剝削 | HUD 數據分類、剝削配對 | 近 50 題 ≥90% |
| L9 | 資金管理與 tilt 控制 | 數值、情境、檢核表 | 近 50 題 ≥90% |

關卡必須**依序解鎖**（通過 L(n) 才能進 L(n+1)；L1–L2 可隨時複習）。

---

## 2. 通用評分與題型規範

### 2.1 題型（`type`）

| type | 說明 | 輸入 | 評分 |
|---|---|---|---|
| `single_choice` | 單選 | 選項 key | 完全相符才算對 |
| `multi_select` | 複選 | key 集合 | 集合完全相等才算對 |
| `numeric` | 數值輸入 | 數字（可含 `%`、`bb`，需 normalize） | 與答案差 ≤ `tolerance` 算對 |
| `matrix_click` | 13×13 矩陣點選 | 每格選一個代碼（預設循環 F→R→…） | 見 2.2 |
| `ordering` | 排序 | key 序列 | 序列完全相同才算對 |
| `checklist` | 檢核表 | 勾選集合 | 見 L9 |

### 2.2 matrix_click 評分

- `cell_accuracy = 正確格數 / 169`。
- 該題「通過」條件：**錯誤格 ≤ 3，且所有錯誤格都是邊緣格**（見 0.2）。
- 回報 `cell_accuracy`、`wrong_cells[]`（含應為代碼 vs 作答代碼）、`missed_non_border`（錯在非邊緣格的數目，視為嚴重錯誤，講解文字要特別標示）。
- 以組合數加權的 `combo_weighted_error` 一併存檔供分析（錯格 combos 總和 ÷ 1326）。

### 2.3 numeric 正規化

- 接受 `28.6`、`28.6%`、`0.286`（當題目 `unit="percent"` 時，若輸入 ≤1 視為小數，乘 100）。bb 單位接受 `10.5`、`10.5bb`。
- 容許誤差在題目 JSON 以 `tolerance`（絕對值，單位同答案）指定；可選 `tolerance_rel`（相對誤差，取兩者較寬者）。

### 2.4 答對/答錯回饋

- 每題答完立即顯示：對/錯、正確答案、講解（`explain`）。**錯誤時**一律顯示該關的講解模板（用題目變數填空），並附上「重做同類題」按鈕（建議 3 題內重現同一 `tag`）。
- 計時：每題有 `time_limit_s`，**逾時視為錯誤**（記 `timeout=true`），仍顯示講解。

### 2.5 出題抽樣

- 範圍類（L1–L2）：每次抽樣 50% 邊緣格手牌、30% 範圍內非邊緣、20% 範圍外非邊緣；同一手牌 10 題內不重複。
- 非範圍類關卡：依 `difficulty`（1–3）分層，進度內難度比例 1:2:1 起步（<80% 準確率時降為 2:2:0；≥90% 時升為 0:2:2）。

---


---

## 3. 機器可讀範圍表（13×13 矩陣＋手牌清單）

**閱讀方式**：矩陣列/欄順序 `A K Q J T 9 8 7 6 5 4 3 2`；對角線＝對子，右上＝同花（s），左下＝不同花（o）；格內為動作代碼（見 0.2）。每個範圍同時提供「矩陣」與「手牌清單 JSON」，兩者由同一份資料產生並已雙向驗證（見 3.3）。同一內容也存於 `/workspace/poker/ranges.json`。

### 3.1 總表：各範圍的實際組合數與百分比（1326 組合）

計算方式：對子 6、同花 4、不同花 12 組合；百分比 = 組合數 ÷ 1326。「名目」是需求中給的概略百分比，**實際以手牌清單計算出的百分比為準**；程式一律使用手牌清單，不得用百分比反推。

| 範圍 | 說明 | 名目 | 動作:組合數（%） | 動作合計（%） |
|---|---|---|---|---|
| `RFI_UTG` | UTG 開池 (fold to hero) | ~15% | R: 176（13.3%） | 176（13.3%） |
| `RFI_HJ` | HJ 開池 | ~19% | R: 218（16.4%） | 218（16.4%） |
| `RFI_CO` | CO 開池 | ~27% | R: 354（26.7%） | 354（26.7%） |
| `RFI_BTN` | BTN 開池 | 40–45% | R: 558（42.1%） | 558（42.1%） |
| `RFI_SB` | SB 開池 (raise-or-fold, 對 BB 單挑, 3bb) | 35–40% | R: 506（38.2%） | 506（38.2%） |
| `BB_vs_BTN` | BB 面對 BTN 2.5bb 開池 | — | 3: 98（7.4%） / C: 484（36.5%） | 582（43.9%） |
| `SB_vs_BTN_3bet` | SB 面對 BTN 開池: 3bet-or-fold | — | 3: 124（9.4%） | 124（9.4%） |
| `BTN_vs_CO_open` | BTN 面對 CO 開池 | — | 3: 46（3.5%） / C: 92（6.9%） | 138（10.4%） |
| `UTG_vs_3bet` | UTG 開池後面對 3bet | — | 4: 34（2.6%） / C: 30（2.3%） | 64（4.8%） |
| `CO_vs_BTN_3bet` | CO 開池後面對 BTN 3bet | — | 4: 42（3.2%） / C: 74（5.6%） | 116（8.7%） |
| `BTN_vs_BB_3bet` | BTN 開池後面對 BB 3bet | — | 4: 42（3.2%） / C: 130（9.8%） | 172（13.0%） |
| `vs_4bet` | 面對 4bet (100bb) | — | 5: 34（2.6%） | 34（2.6%） |

**重要說明（需求百分比與實際清單的差異）**：
- UTG 的指定清單（77+、A2s–AKs、KQs/KJs/KTs/QJs/JTs、ATo+、KQo）實際組合數為 **176 = 13.3%**，不是名目的 ~15%（~15% 是常見的概略說法；若要真的到 15%（199 組合），需再加約 23 組合）。**本規格依需求維持指定清單，答案以 13.3% 版本為準。**
- HJ 的指定清單（66+、A2s+、K9s+、Q9s+、J9s+、T9s、98s、ATo+、KJo+）實際為 **218 = 16.4%**，不是名目的 ~19%。同樣維持指定清單。
- CO 實際 **354 = 26.7%**（名目 ~27%）、BTN **558 = 42.1%**（名目 40–45%）、SB **506 = 38.2%**（名目 35–40%），均在名目範圍內。
- 各位置「放寬一級」的包含關係：`UTG ⊂ HJ ⊂ CO ⊂ BTN`，且 `SB ⊂ BTN`（SB 為 raise-or-fold，只比 BTN 稍緊，因為有 BB 在後且位置最差）。

### 3.2 範圍明細

#### 3.2.1 `RFI_UTG` — UTG 開池 (fold to hero)

代碼：`R` 加注 2.5bb，`F` 棄牌。手牌定義：`77+`（77–AA，8 手×6=48）、`A2s–AKs`（12×4=48）、`KQs KJs KTs QJs JTs`（5×4=20）、`ATo+`（ATo AJo AQo AKo，4×12=48）、`KQo`（12）。合計 48+48+20+48+12 = 176。

組合數：`R` 176 組合 = 13.3%；合計 176 組合 = 13.3%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   R  R  R  R  R  R  R  R  R  R  R  R  R
 K   R  R  R  R  R  F  F  F  F  F  F  F  F
 Q   R  R  R  R  F  F  F  F  F  F  F  F  F
 J   R  F  F  R  R  F  F  F  F  F  F  F  F
 T   R  F  F  F  R  F  F  F  F  F  F  F  F
 9   F  F  F  F  F  R  F  F  F  F  F  F  F
 8   F  F  F  F  F  F  R  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  R  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  F  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"RFI_UTG":{"R":["AA","AKs","AQs","AJs","ATs","A9s","A8s","A7s","A6s","A5s","A4s","A3s","A2s","AKo","KK","KQs","KJs","KTs","AQo","KQo","QQ","QJs","AJo","JJ","JTs","ATo","TT","99","88","77"]}}
```

#### 3.2.2 `RFI_HJ` — HJ 開池

代碼：`R` / `F`。相較 UTG 新增：66；K9s；Q9s QTs；J9s；T9s；98s；KJo。合計 54+48+16+12+8+4+4+48+24 = 218。

組合數：`R` 218 組合 = 16.4%；合計 218 組合 = 16.4%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   R  R  R  R  R  R  R  R  R  R  R  R  R
 K   R  R  R  R  R  R  F  F  F  F  F  F  F
 Q   R  R  R  R  R  R  F  F  F  F  F  F  F
 J   R  R  F  R  R  R  F  F  F  F  F  F  F
 T   R  F  F  F  R  R  F  F  F  F  F  F  F
 9   F  F  F  F  F  R  R  F  F  F  F  F  F
 8   F  F  F  F  F  F  R  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  R  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  R  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"RFI_HJ":{"R":["AA","AKs","AQs","AJs","ATs","A9s","A8s","A7s","A6s","A5s","A4s","A3s","A2s","AKo","KK","KQs","KJs","KTs","K9s","AQo","KQo","QQ","QJs","QTs","Q9s","AJo","KJo","JJ","JTs","J9s","ATo","TT","T9s","99","98s","88","77","66"]}}
```

#### 3.2.3 `RFI_CO` — CO 開池

代碼：`R` / `F`。相較 HJ 新增：22–55；K6s–K8s；Q8s；J8s；T8s；87s 76s 65s 54s；A8o A9o；KTo；QTo QJo；JTo。

組合數：`R` 354 組合 = 26.7%；合計 354 組合 = 26.7%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   R  R  R  R  R  R  R  R  R  R  R  R  R
 K   R  R  R  R  R  R  R  R  R  F  F  F  F
 Q   R  R  R  R  R  R  R  F  F  F  F  F  F
 J   R  R  R  R  R  R  R  F  F  F  F  F  F
 T   R  R  R  R  R  R  R  F  F  F  F  F  F
 9   R  F  F  F  F  R  R  F  F  F  F  F  F
 8   R  F  F  F  F  F  R  R  F  F  F  F  F
 7   F  F  F  F  F  F  F  R  R  F  F  F  F
 6   F  F  F  F  F  F  F  F  R  R  F  F  F
 5   F  F  F  F  F  F  F  F  F  R  R  F  F
 4   F  F  F  F  F  F  F  F  F  F  R  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  R  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  R
```

手牌清單（JSON）：

```json
{"RFI_CO":{"R":["AA","AKs","AQs","AJs","ATs","A9s","A8s","A7s","A6s","A5s","A4s","A3s","A2s","AKo","KK","KQs","KJs","KTs","K9s","K8s","K7s","K6s","AQo","KQo","QQ","QJs","QTs","Q9s","Q8s","AJo","KJo","QJo","JJ","JTs","J9s","J8s","ATo","KTo","QTo","JTo","TT","T9s","T8s","A9o","99","98s","A8o","88","87s","77","76s","66","65s","55","54s","44","33","22"]}}
```

#### 3.2.4 `RFI_BTN` — BTN 開池

代碼：`R` / `F`。相較 CO 再放寬：K2s–K5s；Q4s–Q7s；J6s–J7s；T6s–T7s；96s 97s；85s 86s；75s；64s；A2o–A7o；K9o；Q9o；J9o；T9o；98o。

組合數：`R` 558 組合 = 42.1%；合計 558 組合 = 42.1%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   R  R  R  R  R  R  R  R  R  R  R  R  R
 K   R  R  R  R  R  R  R  R  R  R  R  R  R
 Q   R  R  R  R  R  R  R  R  R  R  R  F  F
 J   R  R  R  R  R  R  R  R  R  F  F  F  F
 T   R  R  R  R  R  R  R  R  R  F  F  F  F
 9   R  R  R  R  R  R  R  R  R  F  F  F  F
 8   R  F  F  F  F  R  R  R  R  R  F  F  F
 7   R  F  F  F  F  F  F  R  R  R  F  F  F
 6   R  F  F  F  F  F  F  F  R  R  R  F  F
 5   R  F  F  F  F  F  F  F  F  R  R  F  F
 4   R  F  F  F  F  F  F  F  F  F  R  F  F
 3   R  F  F  F  F  F  F  F  F  F  F  R  F
 2   R  F  F  F  F  F  F  F  F  F  F  F  R
```

手牌清單（JSON）：

```json
{"RFI_BTN":{"R":["AA","AKs","AQs","AJs","ATs","A9s","A8s","A7s","A6s","A5s","A4s","A3s","A2s","AKo","KK","KQs","KJs","KTs","K9s","K8s","K7s","K6s","K5s","K4s","K3s","K2s","AQo","KQo","QQ","QJs","QTs","Q9s","Q8s","Q7s","Q6s","Q5s","Q4s","AJo","KJo","QJo","JJ","JTs","J9s","J8s","J7s","J6s","ATo","KTo","QTo","JTo","TT","T9s","T8s","T7s","T6s","A9o","K9o","Q9o","J9o","T9o","99","98s","97s","96s","A8o","98o","88","87s","86s","85s","A7o","77","76s","75s","A6o","66","65s","64s","A5o","55","54s","A4o","44","A3o","33","A2o","22"]}}
```

#### 3.2.5 `RFI_SB` — SB 開池 (raise-or-fold, 對 BB 單挑, 3bb)

代碼：`R` 加注到 3bb / `F` 棄牌（**不 limp**）。對手只有 BB 一人，範圍略緊於 BTN。

組合數：`R` 506 組合 = 38.2%；合計 506 組合 = 38.2%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   R  R  R  R  R  R  R  R  R  R  R  R  R
 K   R  R  R  R  R  R  R  R  R  R  R  F  F
 Q   R  R  R  R  R  R  R  R  R  F  F  F  F
 J   R  R  R  R  R  R  R  R  F  F  F  F  F
 T   R  R  R  R  R  R  R  R  F  F  F  F  F
 9   R  R  R  R  R  R  R  R  F  F  F  F  F
 8   R  F  F  F  F  F  R  R  R  F  F  F  F
 7   R  F  F  F  F  F  F  R  R  F  F  F  F
 6   R  F  F  F  F  F  F  F  R  R  F  F  F
 5   R  F  F  F  F  F  F  F  F  R  R  F  F
 4   R  F  F  F  F  F  F  F  F  F  R  F  F
 3   R  F  F  F  F  F  F  F  F  F  F  R  F
 2   R  F  F  F  F  F  F  F  F  F  F  F  R
```

手牌清單（JSON）：

```json
{"RFI_SB":{"R":["AA","AKs","AQs","AJs","ATs","A9s","A8s","A7s","A6s","A5s","A4s","A3s","A2s","AKo","KK","KQs","KJs","KTs","K9s","K8s","K7s","K6s","K5s","K4s","AQo","KQo","QQ","QJs","QTs","Q9s","Q8s","Q7s","Q6s","AJo","KJo","QJo","JJ","JTs","J9s","J8s","J7s","ATo","KTo","QTo","JTo","TT","T9s","T8s","T7s","A9o","K9o","Q9o","J9o","T9o","99","98s","97s","A8o","88","87s","86s","A7o","77","76s","A6o","66","65s","A5o","55","54s","A4o","44","A3o","33","A2o","22"]}}
```

#### 3.2.6 `BB_vs_BTN` — BB 面對 BTN 2.5bb 開池

代碼：`3` 3bet 到 10bb，`C` 跟注，`F` 棄牌。3bet 價值：TT+、AJs+、KQs、AQo+、KQo；3bet 詐唬：A5s–A2s。防守頻率合計 = 3bet + 跟注（見 3.1 表）。

組合數：`3` 98 組合 = 7.4%；`C` 484 組合 = 36.5%；合計 582 組合 = 43.9%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   3  3  3  3  C  C  C  C  C  3  3  3  3
 K   3  3  3  C  C  C  C  C  C  C  C  C  F
 Q   3  3  3  C  C  C  C  C  C  C  F  F  F
 J   C  C  C  3  C  C  C  C  C  F  F  F  F
 T   C  C  C  C  3  C  C  C  C  F  F  F  F
 9   C  C  C  C  C  C  C  C  C  C  F  F  F
 8   C  C  C  C  C  C  C  C  C  C  F  F  F
 7   C  F  F  F  F  F  F  C  C  C  C  F  F
 6   C  F  F  F  F  F  F  F  C  C  C  C  F
 5   C  F  F  F  F  F  F  F  F  C  C  C  F
 4   F  F  F  F  F  F  F  F  F  F  C  C  F
 3   F  F  F  F  F  F  F  F  F  F  F  C  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  C
```

手牌清單（JSON）：

```json
{"BB_vs_BTN":{"3":["AA","AKs","AQs","AJs","A5s","A4s","A3s","A2s","AKo","KK","KQs","AQo","KQo","QQ","JJ","TT"],
  "C":["ATs","A9s","A8s","A7s","A6s","KJs","KTs","K9s","K8s","K7s","K6s","K5s","K4s","K3s","QJs","QTs","Q9s","Q8s","Q7s","Q6s","Q5s","AJo","KJo","QJo","JTs","J9s","J8s","J7s","J6s","ATo","KTo","QTo","JTo","T9s","T8s","T7s","T6s","A9o","K9o","Q9o","J9o","T9o","99","98s","97s","96s","95s","A8o","K8o","Q8o","J8o","T8o","98o","88","87s","86s","85s","A7o","77","76s","75s","74s","A6o","66","65s","64s","63s","A5o","55","54s","53s","44","43s","33","22"]}}
```

#### 3.2.7 `SB_vs_BTN_3bet` — SB 面對 BTN 開池: 3bet-or-fold

代碼：`3` 3bet 到 10bb，`F` 棄牌（SB 3bet-or-fold，沒有跟注）。

組合數：`3` 124 組合 = 9.4%；合計 124 組合 = 9.4%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   3  3  3  3  3  F  F  F  F  3  3  3  3
 K   3  3  3  3  F  F  F  F  F  F  F  F  F
 Q   3  3  3  F  F  F  F  F  F  F  F  F  F
 J   3  F  F  3  F  F  F  F  F  F  F  F  F
 T   F  F  F  F  3  F  F  F  F  F  F  F  F
 9   F  F  F  F  F  3  F  F  F  F  F  F  F
 8   F  F  F  F  F  F  F  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  F  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  F  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"SB_vs_BTN_3bet":{"3":["AA","AKs","AQs","AJs","ATs","A5s","A4s","A3s","A2s","AKo","KK","KQs","KJs","AQo","KQo","QQ","AJo","JJ","TT","99"]}}
```

#### 3.2.8 `BTN_vs_CO_open` — BTN 面對 CO 開池

代碼：`3` 3bet 到 7.5bb，`C` 跟注，`F` 棄牌。

組合數：`3` 46 組合 = 3.5%；`C` 92 組合 = 6.9%；合計 138 組合 = 10.4%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   3  3  3  C  C  F  F  F  F  3  3  F  F
 K   3  3  C  C  F  F  F  F  F  F  F  F  F
 Q   C  C  3  C  F  F  F  F  F  F  F  F  F
 J   F  F  F  C  C  F  F  F  F  F  F  F  F
 T   F  F  F  F  C  C  F  F  F  F  F  F  F
 9   F  F  F  F  F  C  C  F  F  F  F  F  F
 8   F  F  F  F  F  F  C  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  C  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  C  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"BTN_vs_CO_open":{"3":["AA","AKs","AQs","A5s","A4s","AKo","KK","QQ"],
  "C":["AJs","ATs","KQs","KJs","AQo","KQo","QJs","JJ","JTs","TT","T9s","99","98s","88","77","66"]}}
```

#### 3.2.9 `UTG_vs_3bet` — UTG 開池後面對 3bet

UTG 開池後被後位玩家 3bet。代碼：`4` 4bet 到約 22–24bb，`C` 跟注，`F` 棄牌。

組合數：`4` 34 組合 = 2.6%；`C` 30 組合 = 2.3%；合計 64 組合 = 4.8%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   4  4  C  C  F  F  F  F  F  F  F  F  F
 K   4  4  C  F  F  F  F  F  F  F  F  F  F
 Q   F  F  4  F  F  F  F  F  F  F  F  F  F
 J   F  F  F  C  F  F  F  F  F  F  F  F  F
 T   F  F  F  F  C  F  F  F  F  F  F  F  F
 9   F  F  F  F  F  C  F  F  F  F  F  F  F
 8   F  F  F  F  F  F  F  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  F  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  F  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"UTG_vs_3bet":{"4":["AA","AKs","AKo","KK","QQ"],
  "C":["AQs","AJs","KQs","JJ","TT","99"]}}
```

#### 3.2.10 `CO_vs_BTN_3bet` — CO 開池後面對 BTN 3bet

CO 開池後被 BTN 3bet 到 7.5bb。代碼：`4` / `C` / `F`；4bet 詐唬：A5s、A4s。

組合數：`4` 42 組合 = 3.2%；`C` 74 組合 = 5.6%；合計 116 組合 = 8.7%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   4  4  C  C  C  F  F  F  F  4  4  F  F
 K   4  4  C  C  F  F  F  F  F  F  F  F  F
 Q   C  F  4  C  F  F  F  F  F  F  F  F  F
 J   F  F  F  C  C  F  F  F  F  F  F  F  F
 T   F  F  F  F  C  C  F  F  F  F  F  F  F
 9   F  F  F  F  F  C  F  F  F  F  F  F  F
 8   F  F  F  F  F  F  C  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  C  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  F  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"CO_vs_BTN_3bet":{"4":["AA","AKs","A5s","A4s","AKo","KK","QQ"],
  "C":["AQs","AJs","ATs","KQs","KJs","AQo","QJs","JJ","JTs","TT","T9s","99","88","77"]}}
```

#### 3.2.11 `BTN_vs_BB_3bet` — BTN 開池後面對 BB 3bet

BTN 開池後被 BB 3bet 到 10bb。代碼：`4` / `C` / `F`；4bet 詐唬：A5s、A4s。

組合數：`4` 42 組合 = 3.2%；`C` 130 組合 = 9.8%；合計 172 組合 = 13.0%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   4  4  C  C  C  C  F  F  F  4  4  F  F
 K   4  4  C  C  C  F  F  F  F  F  F  F  F
 Q   C  C  4  C  C  F  F  F  F  F  F  F  F
 J   C  F  F  C  C  F  F  F  F  F  F  F  F
 T   F  F  F  F  C  C  F  F  F  F  F  F  F
 9   F  F  F  F  F  C  C  F  F  F  F  F  F
 8   F  F  F  F  F  F  C  C  F  F  F  F  F
 7   F  F  F  F  F  F  F  C  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  C  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  C  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"BTN_vs_BB_3bet":{"4":["AA","AKs","A5s","A4s","AKo","KK","QQ"],
  "C":["AQs","AJs","ATs","A9s","KQs","KJs","KTs","AQo","KQo","QJs","QTs","AJo","JJ","JTs","TT","T9s","99","98s","88","87s","77","66","55"]}}
```

#### 3.2.12 `vs_4bet` — 面對 4bet (100bb)

面對 4bet（100bb 深）。代碼：`5` 全下，其餘 `F`（JJ 與 4bet 詐唬牌 A5s/A4s 都棄牌）。

組合數：`5` 34 組合 = 2.6%；合計 34 組合 = 2.6%。

矩陣：

```text
     A  K  Q  J  T  9  8  7  6  5  4  3  2
 A   5  5  F  F  F  F  F  F  F  F  F  F  F
 K   5  5  F  F  F  F  F  F  F  F  F  F  F
 Q   F  F  5  F  F  F  F  F  F  F  F  F  F
 J   F  F  F  F  F  F  F  F  F  F  F  F  F
 T   F  F  F  F  F  F  F  F  F  F  F  F  F
 9   F  F  F  F  F  F  F  F  F  F  F  F  F
 8   F  F  F  F  F  F  F  F  F  F  F  F  F
 7   F  F  F  F  F  F  F  F  F  F  F  F  F
 6   F  F  F  F  F  F  F  F  F  F  F  F  F
 5   F  F  F  F  F  F  F  F  F  F  F  F  F
 4   F  F  F  F  F  F  F  F  F  F  F  F  F
 3   F  F  F  F  F  F  F  F  F  F  F  F  F
 2   F  F  F  F  F  F  F  F  F  F  F  F  F
```

手牌清單（JSON）：

```json
{"vs_4bet":{"5":["AA","AKs","AKo","KK","QQ"]}}
```

### 3.3 一致性驗證結果

本文件完成後，另以獨立腳本（只讀取本檔 Markdown，不使用產生器的資料）逐項驗證，結果如下，全部通過：

- 12 個範圍的矩陣皆為 13×13，列/欄標頭順序為 `A K Q J T 9 8 7 6 5 4 3 2`，所有 169 格的手牌名稱與代碼和「手牌清單 JSON」**雙向一致**（沒有缺漏、沒有重複、沒有同一手牌出現在兩個動作）。
- 由矩陣重新計算的各動作組合數，與清單計算值、以及本文宣稱的數字完全相同；169 格合計 1326 組合。
- UTG 清單與需求逐字比對相符（77+、A2s–AKs、KQs、KJs、KTs、QJs、JTs、ATo+、KQo）；HJ 清單與需求相符（UTG + 66、K9s、Q9s、QTs、J9s、T9s、98s、KJo）。
- 包含關係成立：`UTG ⊂ HJ ⊂ CO ⊂ BTN`、`SB ⊂ BTN`。

| 範圍 | 清單手牌類型數 | 組合數 | 百分比 |
|---|---|---|---|
| RFI_UTG | 30 類 | 176 | 13.3% |
| RFI_HJ | 38 類 | 218 | 16.4% |
| RFI_CO | 見清單 | 354 | 26.7% |
| RFI_BTN | 見清單 | 558 | 42.1% |
| RFI_SB | 見清單 | 506 | 38.2% |
| BB_vs_BTN（3+C） | 見清單 | 98 + 484 = 582 | 7.4% + 36.5% = 43.9% |


## 4. 各關卡規格（L1–L9）

> 每關包含：教學要點、題型、答案鍵／評分規則、錯誤講解模板、範例題（JSON，含答案）。
> 範例題中的 `answer.range_ref` 表示「查第 3 章的範圍表」；`explain.vars` 為講解模板要填入的變數。
> 講解模板中的 `{變數}` 由程式以題目資料填入。

### L1 — 起手牌與位置（RFI）

**教學要點**
1. 位置順序與意義：越後面資訊越多、可玩範圍越寬。
2. UTG 最緊（13.3%），之後每個位置「再放寬一級」：HJ → CO → BTN；SB 是 raise-or-fold（不 limp）。
3. 記憶口訣：
   - UTG：「77 起跳；A 同花全收；不同花到 AT 加 KQ；人頭同花 KQ/KJ/KT/QJ，再加 JT」。
   - HJ：「UTG 再放寬一格」＝對子降到 66、K9s+/Q9s+/J9s+、再加 T9s 98s、KJo。
   - CO：「所有對子、所有 Ax 同花、K6s+/Q8s+/J8s+、同花連張下探到 54s、A8o+ 與 KTo+/QTo+/JTo」。
   - BTN：「幾乎所有同花、所有 Ax、K9o+ 以上的不同花人頭」。
4. NL2 注意：不 limp；面對 limper 用 iso-raise（4bb + 每位 limper 1bb）加注強牌，範圍＝該位置的 RFI 範圍（SB/BB 同理，可用 BTN 範圍）；弱牌棄牌。

**題型**
| 代碼 | 題型 | type | 說明 | time_limit_s |
|---|---|---|---|---|
| L1-A | 單手 RFI 判斷 | `single_choice` | 「你在 {pos}，前面全棄牌，手牌 {hand}」→ R/F | 8 |
| L1-B | 範圍矩陣點選 | `matrix_click` | 「請標出 {pos} 的 RFI 範圍」→ 每格 R/F | 180 |
| L1-C | 位置排序 | `ordering` | 把 6 個位置依「翻前行動順序」或「翻後行動順序」排列 | 20 |
| L1-D | 位置概念 | `single_choice` | 「翻後誰最後行動？」「BTN 的下一位是？」 | 10 |
| L1-E | 面對 limper | `single_choice` | 「{pos} 手牌 {hand}，一位玩家 limp」→ ISO（4bb）/ FOLD；限制：只要手牌在該位置 RFI 範圍內即為 ISO，否則 FOLD；**永遠沒有 limp/call 選項為正確** | 10 |

**答案鍵**
- L1-A：`answer = RFI_{pos}[hand]`（R 或 F），查第 3 章。SB 題的 R 即「加注 3bb」，無 limp 選項（若提供 limp 選項作為干擾項，一律錯）。
- L1-B：`range_ref = RFI_{pos}`，用 2.2 的矩陣評分。
- L1-C：翻前序 `UTG,HJ,CO,BTN,SB,BB`；翻後序 `SB,BB,UTG,HJ,CO,BTN`。
- L1-D：BTN 最後行動；翻前 UTG 先、BB 最後；BB 翻前最後翻後第二個。
- L1-E：同 L1-A 的查表邏輯。

**錯誤講解模板**
- `L1.rfi.wrong`：
  「{hand} 在 {pos} 應該 **{correct_action_zh}**。{pos} 的開池範圍約 {pct}%（{combos} 組合）。{reason}」
  - `reason` 規則（依序判斷）：
    1. 若 `hand` 屬於範圍且是「新增層」（在該位置範圍但不在前一位置範圍）：「這手牌是從 {prev_pos} 再放寬一級才加入的：{added_layer_desc}。」
    2. 若 `hand` 不屬於範圍，但屬於下一位置範圍：「這手牌要等到 {next_pos} 才能開，在 {pos} 後面還有 {players_behind} 位玩家，被 3bet 或被壓制的風險高。」
    3. 若 `hand` 遠離範圍（非邊緣）：「這手牌太弱／不連張／缺乏同花，在 {pos} 開池的長期期望值為負（含抽水）。」
  - 若作答者選了 limp：加註「NL2 抽水高，limp 既沒有主動權也無法孤立對手，一律 加注或棄牌。」
- `L1.matrix.wrong`：「你有 {n_wrong} 格錯誤，其中 {n_missed_border} 格是邊緣格。漏標：{missed_list}；多標：{extra_list}。」並在矩陣上用紅框標出錯格、綠框標出正確但漏掉者。
- `L1.order.wrong`：「翻前順序是 UTG→HJ→CO→BTN→SB→BB；翻後順序 SB 最先、BTN 最後。BTN 有位置優勢，所以範圍最寬。」

**範例題**
```json
[
  {
    "id": "L1-A-0001", "level": 1, "type": "single_choice", "time_limit_s": 8, "difficulty": 1,
    "stem": {"pos": "UTG", "hand": "KQo", "situation": "folded_to_hero"},
    "prompt_zh": "你在 UTG，前面沒人，手牌 KQo。怎麼做？",
    "options": [{"key": "R", "label_zh": "加注 2.5bb"}, {"key": "F", "label_zh": "棄牌"}],
    "answer": {"kind": "exact", "value": "R", "range_ref": "RFI_UTG"},
    "explain": {"template_id": "L1.rfi.wrong", "vars": {"hand": "KQo", "pos": "UTG", "correct_action_zh": "加注 2.5bb", "pct": 13.3, "combos": 176}}
  },
  {
    "id": "L1-A-0002", "level": 1, "type": "single_choice", "time_limit_s": 8, "difficulty": 2,
    "stem": {"pos": "HJ", "hand": "66", "situation": "folded_to_hero"},
    "prompt_zh": "你在 HJ，前面全棄牌，手牌 66。怎麼做？",
    "options": [{"key": "R", "label_zh": "加注 2.5bb"}, {"key": "F", "label_zh": "棄牌"}],
    "answer": {"kind": "exact", "value": "R", "range_ref": "RFI_HJ"},
    "explain": {"template_id": "L1.rfi.wrong", "vars": {"hand": "66", "pos": "HJ", "correct_action_zh": "加注 2.5bb", "pct": 16.4, "combos": 218}}
  },
  {
    "id": "L1-B-0001", "level": 1, "type": "matrix_click", "time_limit_s": 180, "difficulty": 3,
    "stem": {"pos": "BTN"},
    "prompt_zh": "請在矩陣上標出 BTN 的 RFI 範圍（R=加注，F=棄牌）。",
    "codes_allowed": ["R", "F"],
    "answer": {"kind": "matrix", "range_ref": "RFI_BTN"},
    "grading": {"max_wrong_cells": 3, "wrong_must_be_borderline": true},
    "explain": {"template_id": "L1.matrix.wrong", "vars": {}}
  }
]
```

---

### L2 — 3bet 與面對 3bet

**教學要點**
1. NL2 的 3bet 以**線性（linear）價值範圍**為主：強牌（TT+、AJs+/AQo+、KQ）直接 3bet 要價值，因為鬆被動對手的跟注範圍很寬、會用較差牌付錢；**不使用大量「極化」詐唬**。
2. 只加少量**同花 Ax 詐唬 3bet**（A5s–A2s 或 A5s–A4s）：有阻擋 AA/AK、有後門同花與順子潛力。
3. 位置決定防守：IP（BTN）可以多跟注（call），OOP（SB）採 **3bet-or-fold**（不跟注，因為 OOP 加抽水難以實現勝率），BB 因底池賠率好可寬防守（見 BB_vs_BTN）。
4. 面對 3bet（我們是開池者）：
   - 只用 **QQ+、AK** 做 4bet 價值；`A5s/A4s` 作為少量 4bet 詐唬（只在 CO、BTN 對手 3bet 範圍較寬時使用）。
   - 跟注範圍：對子（中小）、AQs/AJs/KQs 等強同花、同花連張（只 IP）。
   - 其餘棄牌。面對 4bet：`QQ+、AKs、AKo` 全下（5bet shove），其餘一律棄牌（包含 A5s/A4s 的 4bet 詐唬，被 4bet 時直接棄牌）。JJ 在 100bb 面對 4bet：棄牌。
5. NL2 剝削提示：對手 3bet 頻率極低（<3%）時，面對他們的 3bet 只用 `QQ+, AK` 繼續（更緊）；對手 3bet 很高（≥9%）時，多跟注（call）中等對子與同花連張，並可加入 A5s/A4s 4bet。

**題型**
| 代碼 | 題型 | type | 說明 | time_limit_s |
|---|---|---|---|---|
| L2-A | 對開池的反應 | `single_choice` | 「你在 {hero_pos}，{open_pos} 開池 {open_size}，手牌 {hand}」→ 3bet / 跟注 / 棄牌 | 10 |
| L2-B | 面對 3bet | `single_choice` | 「你在 {hero_pos} 開池，{villain_pos} 3bet 到 {size}，手牌 {hand}」→ 4bet / 跟注 / 棄牌 | 10 |
| L2-C | 面對 4bet | `single_choice` | 「你 3bet/開池後被 4bet，手牌 {hand}」→ 全下 / 棄牌 | 8 |
| L2-D | 3bet 尺寸 | `numeric` | 「對手 {pos} 開 {open}bb，你是 {ip_oop}，3bet 應該多少 bb？」 | 15 |
| L2-E | 範圍矩陣點選 | `matrix_click` | 標出 BB_vs_BTN（3/C/F）、SB_vs_BTN_3bet（3/F）、BTN_vs_CO_open（3/C/F）、UTG_vs_3bet、CO_vs_BTN_3bet、BTN_vs_BB_3bet（4/C/F） | 240 |

**可出題的情境（僅限已提供範圍表者）**
| spot_id | 英雄 | 對手 | 動作集合 | range_ref |
|---|---|---|---|---|
| `BB_vs_BTN` | BB（OOP） | BTN 開 2.5bb | 3 / C / F | `BB_vs_BTN` |
| `SB_vs_BTN` | SB（OOP） | BTN 開 2.5bb | 3 / F（3bet-or-fold） | `SB_vs_BTN_3bet` |
| `BTN_vs_CO` | BTN（IP） | CO 開 2.5bb | 3 / C / F | `BTN_vs_CO_open` |
| `UTG_open_vs_3bet` | UTG（先開池，被後位 3bet） | 任一後位 3bet | 4 / C / F | `UTG_vs_3bet` |
| `CO_open_vs_BTN_3bet` | CO | BTN 3bet 到 7.5bb | 4 / C / F | `CO_vs_BTN_3bet` |
| `BTN_open_vs_BB_3bet` | BTN | BB 3bet 到 10bb | 4 / C / F | `BTN_vs_BB_3bet` |
| `vs_4bet` | 任一 | 4bet | 5（全下）/ F | `vs_4bet` |

> 範圍表以外的情境（例如 BB vs UTG、HJ vs 3bet）v1.0 **不出題**；未來版本再補表。

**答案鍵**
- L2-A/B/C：`answer = RANGE[range_ref][hand]`（缺省 F）。
- L2-D：IP 3bet = `open × 3`；OOP 3bet = `open × 4`；`tolerance = 0.5`（bb）。例：BTN 開 2.5bb，BB（OOP）3bet = 10bb；CO 開 2.5bb，BTN（IP）3bet = 7.5bb。
- L2-E：同 2.2 的矩陣評分。

**錯誤講解模板**
- `L2.vs_open.wrong`：「{hand} 在 {hero_pos} 面對 {open_pos} 開池應該 **{correct_action_zh}**。{why}」
  - `why`：
    - 若正確為 3 且是價值牌（屬於 TT+/AJs+/KQ/AQo+）：「這是價值 3bet：NL2 對手會用較差牌跟注，所以直接 3bet 拿價值。」
    - 若正確為 3 且是 A5s–A2s：「這是詐唬 3bet：有 A 阻擋 AA/AK，且同花有後門潛力；只用 A5s–A2s 這幾手，數量要少。」
    - 若正確為 C：「這手牌有不錯勝率但不夠強到 3bet；{ip_or_oop_note}。」（IP：「你有位置，可以跟注看翻牌」；OOP：「BB 底池賠率好，可以防守」）
    - 若正確為 F：「這手牌太弱，跟注長期虧損（含抽水）。」
    - 若英雄是 SB 且選了跟注：「SB 對 BTN 採 3bet-or-fold，OOP 跟注實現勝率差、抽水又高。」
- `L2.vs_3bet.wrong`：「面對 3bet，{hand} 應 **{correct_action_zh}**。4bet 只用 QQ+、AK{bluff_note}；中等對子與強同花可跟注（IP 更多）；其餘棄牌。」`bluff_note` 在 CO/BTN 情境為「，再加 A5s/A4s 當少量詐唬」，UTG 情境為空字串。
- `L2.vs_4bet.wrong`：「面對 4bet，100bb 深只用 QQ+、AK 全下；其他（包含 JJ 與 4bet 詐唬牌 A5s/A4s）棄牌。」
- `L2.size.wrong`：「3bet 尺寸：IP 約 3 倍（{open}→{ip_size}bb）；OOP 約 4 倍（{open}→{oop_size}bb），因為 OOP 要收更多錢、並避免給對手好的賠率。」

**範例題**
```json
[
  {
    "id": "L2-A-0001", "level": 2, "type": "single_choice", "time_limit_s": 10, "difficulty": 1,
    "stem": {"spot_id": "BB_vs_BTN", "hero_pos": "BB", "open_pos": "BTN", "open_size_bb": 2.5, "hand": "A5s"},
    "prompt_zh": "BTN 開池 2.5bb，你在 BB，手牌 A5s。怎麼做？",
    "options": [{"key": "3", "label_zh": "3bet 到 10bb"}, {"key": "C", "label_zh": "跟注"}, {"key": "F", "label_zh": "棄牌"}],
    "answer": {"kind": "exact", "value": "3", "range_ref": "BB_vs_BTN"},
    "explain": {"template_id": "L2.vs_open.wrong", "vars": {"hand": "A5s", "hero_pos": "BB", "open_pos": "BTN", "correct_action_zh": "3bet", "bluff_type": "suited_ax"}}
  },
  {
    "id": "L2-B-0001", "level": 2, "type": "single_choice", "time_limit_s": 10, "difficulty": 2,
    "stem": {"spot_id": "CO_open_vs_BTN_3bet", "hero_pos": "CO", "villain_pos": "BTN", "three_bet_size_bb": 7.5, "hand": "AJs"},
    "prompt_zh": "你在 CO 開池 2.5bb，BTN 3bet 到 7.5bb，你拿 AJs。怎麼做？",
    "options": [{"key": "4", "label_zh": "4bet 到 22bb"}, {"key": "C", "label_zh": "跟注"}, {"key": "F", "label_zh": "棄牌"}],
    "answer": {"kind": "exact", "value": "C", "range_ref": "CO_vs_BTN_3bet"},
    "explain": {"template_id": "L2.vs_3bet.wrong", "vars": {"hand": "AJs", "correct_action_zh": "跟注", "bluff_note": "，再加 A5s/A4s 當少量詐唬"}}
  },
  {
    "id": "L2-D-0001", "level": 2, "type": "numeric", "time_limit_s": 15, "difficulty": 1, "unit": "bb",
    "stem": {"open_pos": "BTN", "open_size_bb": 2.5, "hero_pos": "BB", "ip_oop": "OOP"},
    "prompt_zh": "BTN 開池 2.5bb，你在 BB 要 3bet，尺寸應約幾 bb？",
    "answer": {"kind": "numeric", "value": 10, "tolerance": 0.5},
    "explain": {"template_id": "L2.size.wrong", "vars": {"open": 2.5, "ip_size": 7.5, "oop_size": 10}}
  }
]
```

---

### L3 — 翻牌 c-bet（單次加注底池、單挑）

**前提**：翻前我是加注者（PFR），只有一位對手跟注，我們在翻牌圈第一次決策（持續下注 c-bet）。對手預設為「NL2 一般鬆被動」；若題目指定 `villain_type="station"`，套用跟注站覆寫。

**教學要點**
1. IP（有位置）可以 c-bet 較寬；OOP（無位置）c-bet 較緊。
2. 乾燥牌面（dry）用小注（約 33% 底池）；潮濕牌面（wet）用大注（約 66%）、只用價值與強抽牌下注。
3. 單調（monotone）與成對（paired）牌面：小注或過牌，範圍很窄。
4. 對跟注站：**價值下注更薄更大、詐唬（air）改過牌**；弱抽牌不再半詐唬。

**手牌分類**（程式需有 `classify_hand(hero_cards, board)` → 下列五類之一，**依序判斷第一個成立者**）：
1. `value`：成牌為「三條或更好（含順子、同花）」、或雙對（兩張手牌都用上）、或**超對（overpair）**、或**頂對且踢腳 ≥ J**。
2. `strong_draw`：同花聽牌（4 張同花含至少 1 張手牌）、兩頭順子聽牌（OESD）、或任何「成對 + 聽牌」。
3. `medium`：其他任意成對（頂對踢腳 < J、第二對、第三對、低於牌面的口袋對）。
4. `weak_draw`：卡順（gutshot）、或兩張手牌都高於牌面最高張（兩張 overcards）、或「後門同花聽牌 + 至少一張 overcard」。
5. `air`：以上皆非。

**牌面標籤輸入**（由 L4 的分類函式產生）：`dry_high`、`dry_low`、`wet`（含 semi_wet）、`monotone`、`paired`。
**c-bet 答案表**（`CBET_TABLE[texture][ip_oop][hand_class]`；`B33` = 下注約 33% 底池，`B66` = 約 66% 底池，`X` = 過牌）：

```json
{
  "dry_high": {
    "IP":  {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "B33", "air": "B33"},
    "OOP": {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "X",   "air": "X"}
  },
  "dry_low": {
    "IP":  {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "X",   "air": "B33"},
    "OOP": {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "X",   "air": "X"}
  },
  "wet": {
    "IP":  {"value": "B66", "medium": "X", "strong_draw": "B66", "weak_draw": "X",   "air": "X"},
    "OOP": {"value": "B66", "medium": "X", "strong_draw": "B66", "weak_draw": "X",   "air": "X"}
  },
  "monotone": {
    "IP":  {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "X",   "air": "X"},
    "OOP": {"value": "B33", "medium": "X", "strong_draw": "X",   "weak_draw": "X",   "air": "X"}
  },
  "paired": {
    "IP":  {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "B33", "air": "B33"},
    "OOP": {"value": "B33", "medium": "X", "strong_draw": "B33", "weak_draw": "X",   "air": "X"}
  }
}
```

**跟注站覆寫**（`villain_type == "station"`）：先查上表，再套用：
- `air` → `X`；`weak_draw` → `X`；`strong_draw` 維持原答案。
- `value`：`dry_*`/`paired`/`monotone` 的 `B33` 改為 `B66`；`wet` 維持 `B66`。
- `medium`：維持 `X`（不要用中等牌去餵跟注站的強牌）。

**題型**
| 代碼 | 題型 | type | time_limit_s |
|---|---|---|---|
| L3-A | 「你是 {pos}（IP/OOP）、翻前加注者，翻牌 {board}，手牌 {hand}，單挑」→ B33 / B66 / X | `single_choice` | 15 |
| L3-B | 手牌分類（value/strong_draw/medium/weak_draw/air） | `single_choice` | 12 |
| L3-C | 跟注站版 L3-A | `single_choice` | 15 |

**答案鍵**：L3-A/C 查 `CBET_TABLE`（加覆寫）；L3-B 用 `classify_hand`。不接受「未列選項」；選項固定三個 `B33 / B66 / X`。

**錯誤講解模板**
- `L3.cbet.wrong`：「牌面 {board} 屬於 **{texture_zh}**，你的 {hand} 是 **{hand_class_zh}**，位置 {ip_oop}。正確：**{correct_zh}**。{why}」
  - `why`：
    - 正確為 `B33`（乾燥）：「乾燥牌面對手很少有強牌，小注就能讓較差牌棄牌／付錢，成本低。」
    - 正確為 `B66`（潮濕）：「潮濕牌面對手有很多聽牌，你的價值牌與強抽牌要下大注收費並拒絕對手便宜看牌。」
    - 正確為 `X` 且 `medium`：「中等牌有攤牌價值但不想被加注，過牌控池。」
    - 正確為 `X` 且 `air/weak_draw`：「這是低成功率的詐唬，{station_note}」，`station_note` = 「NL2 對手（尤其跟注站）很少棄牌，詐唬期望值為負。」
    - 作答者選了 `B33` 但正確為 `B66`：「下注太小會讓聽牌便宜追到。」
    - 作答者選了 `B66` 但正確為 `B33`：「乾燥牌面不需要大注，大注只會讓較差牌棄牌。」

**範例題**
```json
[
  {
    "id": "L3-A-0001", "level": 3, "type": "single_choice", "time_limit_s": 15, "difficulty": 1,
    "stem": {"hero_pos": "BTN", "ip_oop": "IP", "board": ["Ks", "7d", "2c"], "hero_cards": ["Ah", "Qd"], "texture": "dry_high", "hand_class": "air", "villain_type": "generic"},
    "prompt_zh": "你在 BTN 開池，BB 跟注。翻牌 K♠7♦2♣，你拿 A♥Q♦，BB 先過牌。怎麼做？",
    "options": [{"key": "B33", "label_zh": "下注 33% 底池"}, {"key": "B66", "label_zh": "下注 66% 底池"}, {"key": "X", "label_zh": "過牌"}],
    "answer": {"kind": "exact", "value": "B33"},
    "explain": {"template_id": "L3.cbet.wrong", "vars": {"texture_zh": "乾燥高牌面", "hand_class_zh": "空氣牌（只有 A 一張過牌）", "ip_oop": "IP", "correct_zh": "下注 33% 底池"}}
  },
  {
    "id": "L3-A-0002", "level": 3, "type": "single_choice", "time_limit_s": 15, "difficulty": 2,
    "stem": {"hero_pos": "CO", "ip_oop": "IP", "board": ["Jh", "Th", "9c"], "hero_cards": ["Qd", "3c"], "texture": "wet", "hand_class": "strong_draw", "villain_type": "generic"},
    "prompt_zh": "你在 CO 開池，BB 跟注，翻牌 J♥T♥9♣，你拿 Q♦3♣（兩頭順子聽牌：K 或 8 成順）。BB 過牌。怎麼做？",
    "options": [{"key": "B33", "label_zh": "下注 33% 底池"}, {"key": "B66", "label_zh": "下注 66% 底池"}, {"key": "X", "label_zh": "過牌"}],
    "answer": {"kind": "exact", "value": "B66"},
    "explain": {"template_id": "L3.cbet.wrong", "vars": {"texture_zh": "潮濕牌面", "hand_class_zh": "強抽牌", "ip_oop": "IP", "correct_zh": "下注 66% 底池"}}
  },
  {
    "id": "L3-C-0001", "level": 3, "type": "single_choice", "time_limit_s": 15, "difficulty": 2,
    "stem": {"hero_pos": "HJ", "ip_oop": "OOP", "board": ["9s", "5d", "2h"], "hero_cards": ["Ac", "Jc"], "texture": "dry_low", "hand_class": "weak_draw", "villain_type": "station"},
    "prompt_zh": "你在 HJ 開池，對手是跟注站（VPIP 45 / PFR 6），對手在 BTN 跟注（你在 HJ 先行動，OOP）。翻牌 9♠5♦2♥，你拿 A♣J♣。怎麼做？",
    "options": [{"key": "B33", "label_zh": "下注 33% 底池"}, {"key": "B66", "label_zh": "下注 66% 底池"}, {"key": "X", "label_zh": "過牌"}],
    "answer": {"kind": "exact", "value": "X"},
    "explain": {"template_id": "L3.cbet.wrong", "vars": {"texture_zh": "乾燥低牌面", "hand_class_zh": "弱聽牌", "ip_oop": "OOP", "correct_zh": "過牌", "station_note": "NL2 對手（尤其跟注站）很少棄牌，詐唬期望值為負。"}}
  }
]
```

> 說明：L3-A-0001 中 A♥Q♦ 在 K♠7♦2♣ 上只有 A 一張高於牌面最高張 K，不是「兩張 overcards」，也無聽牌，歸為 `air`。L3-A-0002 中 Q♦3♣ 在 J♥T♥9♣ 上是兩頭順子聽牌（K 成 K-Q-J-T-9，8 成 Q-J-T-9-8），歸為 `strong_draw`。L3-C-0001 中 A♣J♣ 兩張都高於牌面最高張 9，歸為 `weak_draw`。


---

### L4 — 牌面結構（Board Texture）

**教學要點**
1. 牌面分為：`dry`（乾燥）、`semi_wet`（半潮濕）、`wet`（潮濕）、`monotone`（單調，三張同花）、`paired`（成對）。
2. 高低：`high`（最高張 ≥ Q）、`mid`（最高張 J～8）、`low`（最高張 ≤ 7）。
3. 範圍優勢（誰的範圍更強）：翻前加注者（PFR）持有較多 A/K/高對子；翻前跟注者（尤其 BB）持有較多低牌、連張、小對子。→ A/K/Q 高的乾燥牌面偏向 PFR；低且連張的潮濕牌面偏向跟注者。
4. 對 c-bet 的影響：PFR 有優勢 → 可以小注、高頻；跟注者有優勢 → 要減少 c-bet，只用價值與強抽牌。

**牌面分類函式 `classify_board(flop)`**（機器可實作，輸入三張牌，如 `["As","7d","2c"]`）：
1. 點數：`A=14,K=13,…,2=2`；由大到小排序 `a ≥ b ≥ c`。
2. 花色數 `n_suits`：1=單調、2=雙花（two-tone）、3=彩虹（rainbow）。
3. 若 `n_suits == 1` → `monotone`。否則若點數有重複（`len(set(ranks)) < 3`）→ `paired`。（三條牌面不出題。）
4. 其餘用「潮濕分數 W」：
   - `suit_pts`：rainbow=0、two-tone=2。
   - `span = a − c`；若 `a == 14`，另算 A 當 1 的 `span_wheel`（以 `[b, c, 1]` 排序後最大−最小），取較小者。
   - `conn_pts`：`span ≤ 4` → 3；`span == 5` → 2；`span == 6` → 1；其他 0。
   - `W = suit_pts + conn_pts`。
   - `W ≥ 4` → `wet`；`2 ≤ W ≤ 3` → `semi_wet`；`W ≤ 1` → `dry`。
5. `height`：`a ≥ 12` → `high`；`8 ≤ a ≤ 11` → `mid`；`a ≤ 7` → `low`。
6. 對應到 L3 的 c-bet 牌面標籤：`monotone→monotone`、`paired→paired`、`wet/semi_wet→wet`、`dry→(height==high ? dry_high : dry_low)`。

**範圍優勢函式 `range_advantage(flop)`**（PFR=翻前加注者 vs 翻前跟注者，BB 跟注的單挑底池）：
- 若 `monotone`：`a ≥ 12 → "PFR"`，否則 `"neutral"`。
- 若 `paired`：最高張 `a ≥ 12 → "PFR"`，否則 `"neutral"`。
- 否則：
  - `a ≥ 12` → `"PFR"`。
  - `a ∈ {10, 11}` → `W ≤ 1 → "PFR"`；`W ≥ 2 → "neutral"`。
  - `a ≤ 9` → `W ≥ 2 → "caller"`；`W ≤ 1 → "neutral"`。

**已驗算的對照表**（程式單元測試必須通過）：

| 牌面 | 分類 | W | height | 範圍優勢 | c-bet 標籤 |
|---|---|---|---|---|---|
| A♠7♦2♣ | dry | 1 | high | PFR | dry_high |
| K♠7♦2♣ | dry | 0 | high | PFR | dry_high |
| Q♥8♦3♣ | dry | 0 | high | PFR | dry_high |
| 9♠5♦2♥ | dry | 0 | mid | neutral | dry_low |
| 8♥5♣2♦ | dry | 1 | mid | neutral | dry_low |
| J♠T♠4♥ | semi_wet | 2 | mid | neutral | wet |
| A♠8♠5♥ | semi_wet | 2 | high | PFR | wet |
| J♥T♥9♣ | wet | 5 | mid | neutral | wet |
| 9♠8♠7♦ | wet | 5 | mid | caller | wet |
| 6♦5♦4♣ | wet | 5 | low | caller | wet |
| K♥K♦5♣ | paired | — | high | PFR | paired |
| 7♥7♦2♣ | paired | — | low | neutral | paired |
| T♦8♦3♦ | monotone | — | mid | neutral | monotone |

> 注意：表中 `J♥T♥9♣` 的最高張 J → `a ∈ {10,11}` 且 `W ≥ 2` → `neutral`；`9♠8♠7♦` 的最高張 9 → `caller`。

**題型**
| 代碼 | 題型 | type | time_limit_s |
|---|---|---|---|
| L4-A | 牌面分類（dry/semi_wet/wet/monotone/paired） | `single_choice` | 10 |
| L4-B | 高低分類（high/mid/low） | `single_choice` | 8 |
| L4-C | 範圍優勢（PFR/neutral/caller） | `single_choice` | 12 |
| L4-D | 「這張牌面應該多 c-bet 還是少 c-bet？」（`PFR→多/小注`、`neutral→選擇性`、`caller→少/只用強牌`） | `single_choice` | 12 |

**答案鍵**：全部由上述函式計算，不得手寫（避免不一致）。

**錯誤講解模板**
- `L4.texture.wrong`：「{board} 的潮濕分數 W = {W}（花色 {suit_pts} + 連張 {conn_pts}），所以是 **{label_zh}**。」
- `L4.advantage.wrong`：「牌面最高張 {high_card}，{reason} 所以範圍優勢在 **{adv_zh}**。」，`reason`：
  - PFR：「A/K/Q 高的牌面，翻前加注者的範圍有更多 AK/AQ/大對子。」
  - caller：「低而連張的牌面，BB 跟注範圍有更多小對子與同花連張，加注者較少擊中。」
  - neutral：「雙方範圍接近，c-bet 要靠手牌類型與位置決定。」

**範例題**
```json
[
  {
    "id": "L4-A-0001", "level": 4, "type": "single_choice", "time_limit_s": 10, "difficulty": 1,
    "stem": {"board": ["As", "7d", "2c"]},
    "prompt_zh": "翻牌 A♠7♦2♣ 屬於哪一類？",
    "options": [{"key": "dry", "label_zh": "乾燥"}, {"key": "semi_wet", "label_zh": "半潮濕"}, {"key": "wet", "label_zh": "潮濕"}, {"key": "monotone", "label_zh": "單調"}, {"key": "paired", "label_zh": "成對"}],
    "answer": {"kind": "exact", "value": "dry", "answer_fn": "classify_board"},
    "explain": {"template_id": "L4.texture.wrong", "vars": {"W": 1, "suit_pts": 0, "conn_pts": 1, "label_zh": "乾燥"}}
  },
  {
    "id": "L4-C-0001", "level": 4, "type": "single_choice", "time_limit_s": 12, "difficulty": 2,
    "stem": {"board": ["9s", "8s", "7d"], "pfr_pos": "CO", "caller_pos": "BB"},
    "prompt_zh": "CO 開池、BB 跟注，翻牌 9♠8♠7♦。誰的範圍更有優勢？",
    "options": [{"key": "PFR", "label_zh": "翻前加注者"}, {"key": "neutral", "label_zh": "差不多"}, {"key": "caller", "label_zh": "翻前跟注者"}],
    "answer": {"kind": "exact", "value": "caller", "answer_fn": "range_advantage"},
    "explain": {"template_id": "L4.advantage.wrong", "vars": {"high_card": "9", "adv_zh": "翻前跟注者", "reason_key": "caller"}}
  },
  {
    "id": "L4-C-0002", "level": 4, "type": "single_choice", "time_limit_s": 12, "difficulty": 2,
    "stem": {"board": ["Kh", "Kd", "5c"], "pfr_pos": "BTN", "caller_pos": "BB"},
    "prompt_zh": "BTN 開池、BB 跟注，翻牌 K♥K♦5♣。誰的範圍更有優勢？",
    "options": [{"key": "PFR", "label_zh": "翻前加注者"}, {"key": "neutral", "label_zh": "差不多"}, {"key": "caller", "label_zh": "翻前跟注者"}],
    "answer": {"kind": "exact", "value": "PFR", "answer_fn": "range_advantage"},
    "explain": {"template_id": "L4.advantage.wrong", "vars": {"high_card": "K", "adv_zh": "翻前加注者", "reason_key": "PFR"}}
  }
]
```

---

### L5 — 底池賠率、勝率、Outs、2 與 4 法則、隱含賠率

**公式（全部需寫成可單元測試的函式）**

1. **底池賠率（跟注所需勝率）**：對手在底池 `P`（下注前）下注 `B`，你跟注 `C = B`：
   `required_equity = C / (P + B + C) = B / (P + 2B)`（以小數表示；顯示為百分比）。
2. **Outs 表**（常用）：同花聽牌 9；兩頭順子聽牌（OESD）8；卡順（gutshot）4；兩張過牌（hit pair）6；暗三條（口袋對）→ 抓 set：2 張；同花聽牌＋卡順 12；同花聽牌＋OESD 15。
3. **2 與 4 法則（估算勝率）**：
   - 翻牌圈（還有轉牌＋河牌兩張）：`equity ≈ 4 × outs`；若 `outs > 8`，使用修正：`equity ≈ 4 × outs − (outs − 8)`（%）。
   - 轉牌圈（只剩河牌一張）：`equity ≈ 2 × outs`（%）。
4. **精確勝率**（供答案鍵）：假設未知牌 `N`（翻牌圈 47、轉牌圈 46）：
   - 翻牌圈中到 outs 至少一張：`1 − ((47 − o)/47) × ((46 − o)/46)`。
   - 轉牌圈：`o / 46`。
5. **隱含賠率（implied odds）**：勝率 `eq`（小數）、現有底池（含對手剛下的注）`pot_now`、跟注額 `C`。要達到損益兩平，你「中牌後」平均還需再多贏 `W`：
   `W = C × (1 − eq) / eq − pot_now`。若 `W ≤ 0`，現有底池賠率已足夠，不需隱含賠率。
   - 設牌挖掘（set mining）：口袋對翻牌中三條機率 `≈ 11.8%`（約 1/8.5）；實務法則「**後手籌碼（effective stack behind）至少為跟注額的 15 倍**才值得挖」。
   - 反向隱含賠率：持有「被支配」的牌（例如 A5o 對 AK、K9 對 KQ）中小對時，中牌也可能輸大池，需要打折。
6. **實現勝率（可選）**：OOP 無位置且非堅果的聽牌，只能實現約 90% 勝率；抽水高時，邊緣跟注多半棄牌。（本版只在講解中提及，不在答案鍵扣分。）

**題型**
| 代碼 | 題型 | type | time_limit_s | 容許誤差 |
|---|---|---|---|---|
| L5-A | 算底池賠率（輸入 P、B，填百分比） | `numeric` | 20 | ±1 個百分點 |
| L5-B | 算 outs（輸入手牌＋牌面，填 outs 數） | `numeric` | 20 | 0（需完全相同） |
| L5-C | 用 2 與 4 法則估勝率（給 outs＋街別） | `numeric` | 20 | 對**精確值**±3 個百分點 |
| L5-D | 跟注／棄牌決策（比較 required_equity 與 eq，可含隱含賠率） | `single_choice` | 25 | 無 |
| L5-E | 隱含賠率：需再贏多少 bb（`W`） | `numeric` | 30 | ±1bb（或 ±10% 取較寬者） |

**答案鍵**
- L5-A：`B/(P+2B)×100`。
- L5-B：依「Outs 表」＋題目中標明的「已排除重複 outs」（題目資料直接給 `answer`，不即時計算）。
- L5-C：答案值 = 精確勝率（上節第 4 點）；作答在 ±3pp 內算對。講解同時顯示 2 與 4 法則估值。
- L5-D：`eq_used = 轉牌: o/46；翻牌(兩張): 精確式`；`decision = "call" 若 eq ≥ required_equity 否則 "fold"`；若題目 `implied_ok=true`（後手夠深、對手是跟注站、聽牌為堅果），且 `W ≤ implied_budget_bb`，答案為 `call_implied`。選項集合固定為 `call / fold / call_implied`（只在有 `implied_ok` 時出現第三個選項）。
- L5-E：`W = C×(1−eq)/eq − pot_now`（eq 用該題給定的 `eq`）。

**錯誤講解模板**
- `L5.potodds.wrong`：「你要跟注 {C}，跟注後底池 = {P} + {B} + {C} = {pot_final}。所需勝率 = {C} ÷ {pot_final} = **{required_pct}%**。」
- `L5.outs.wrong`：「{draw_name} 有 {outs} 張 outs。」
- `L5.rule24.wrong`：「{street_zh}：{rule_text}（{outs} outs → 法則估計 {rule_pct}%，精確 {exact_pct}%）。」，`rule_text` = 「4×outs（outs>8 時再減 outs−8）」或「2×outs」。
- `L5.decision.wrong`：「所需勝率 {required_pct}%，你的勝率約 {eq_pct}% → **{correct_zh}**。{implied_note}」，`implied_note`：若需要隱含賠率：「還需中牌後平均再贏 {W}bb，現實中 {feasible_zh}。」
- `L5.implied.wrong`：「W = C×(1−eq)/eq − pot_now = {C}×(1−{eq})/{eq} − {pot_now} = **{W}bb**。」

**範例題**
```json
[
  {
    "id": "L5-A-0001", "level": 5, "type": "numeric", "unit": "percent", "time_limit_s": 20, "difficulty": 1,
    "stem": {"pot_before_bet_bb": 6, "bet_bb": 4},
    "prompt_zh": "底池 6bb，對手下注 4bb。你跟注需要多少勝率？（填百分比）",
    "answer": {"kind": "numeric", "value": 28.6, "tolerance": 1.0},
    "explain": {"template_id": "L5.potodds.wrong", "vars": {"P": 6, "B": 4, "C": 4, "pot_final": 14, "required_pct": 28.6}}
  },
  {
    "id": "L5-C-0001", "level": 5, "type": "numeric", "unit": "percent", "time_limit_s": 20, "difficulty": 2,
    "stem": {"street": "flop", "outs": 9, "draw_name": "同花聽牌"},
    "prompt_zh": "翻牌圈你有同花聽牌（9 outs，尚未到轉牌）。估計到河牌前中牌的機率約多少？（填百分比）",
    "answer": {"kind": "numeric", "value": 35.0, "tolerance": 3.0, "rule_pct": 35, "exact_pct": 34.97},
    "explain": {"template_id": "L5.rule24.wrong", "vars": {"street_zh": "翻牌圈", "rule_text": "4×outs（outs>8 時再減 outs−8）", "outs": 9, "rule_pct": 35, "exact_pct": 35.0}}
  },
  {
    "id": "L5-D-0001", "level": 5, "type": "single_choice", "time_limit_s": 25, "difficulty": 3,
    "stem": {"street": "turn", "pot_before_bet_bb": 12, "bet_bb": 6, "draw_name": "兩頭順子聽牌", "outs": 8, "eq": 0.1739, "implied_ok": true, "implied_budget_bb": 8},
    "prompt_zh": "轉牌底池 12bb，對手下注 6bb。你有兩頭順子聽牌（8 outs，只剩河牌一張）。對手是跟注站，後手還有 70bb。怎麼做？",
    "options": [{"key": "call", "label_zh": "跟注"}, {"key": "fold", "label_zh": "棄牌"}, {"key": "call_implied", "label_zh": "靠隱含賠率跟注"}],
    "answer": {"kind": "exact", "value": "fold", "required_pct": 25.0, "eq_pct": 17.4, "W_bb": 10.5},
    "explain": {"template_id": "L5.decision.wrong", "vars": {"required_pct": 25.0, "eq_pct": 17.4, "correct_zh": "棄牌", "implied_note": "還需中牌後平均再贏 10.5bb，超過這手牌實際能贏到的約 8bb，隱含賠率不夠。"}}
  },
  {
    "id": "L5-E-0001", "level": 5, "type": "numeric", "unit": "bb", "time_limit_s": 30, "difficulty": 3,
    "stem": {"hand": "66", "set_mining": true, "eq": 0.118, "call_bb": 2.5, "pot_now_bb": 4.0},
    "prompt_zh": "你在 BTN 持 66，對手 CO 開池 2.5bb，只有盲注（1.5bb）加上他的 2.5bb 在底池（共 4bb）。你跟注 2.5bb 想挖三條（中三條機率約 11.8%）。損益兩平需要中牌後平均再贏多少 bb？",
    "answer": {"kind": "numeric", "value": 14.7, "tolerance": 1.0, "tolerance_rel": 0.10},
    "explain": {"template_id": "L5.implied.wrong", "vars": {"C": 2.5, "eq": 0.118, "pot_now": 4.0, "W": 14.7}}
  }
]
```
> 備註：L5-D-0001 範例的 `eq` 取 8/46 = 0.1739；所需勝率 6/(12+12) = 25%；`W = 6×(1−0.1739)/0.1739 − 18 = 10.5bb`。後手 70bb 看似充裕，但跟注站的**實際可贏金額**以 `implied_budget_bb`（題目資料）為準，8 < 10.5 → 棄牌。

---

### L6 — 價值下注與詐唬比例、MDF

**公式（單元測試必備）**

設下注前底池為 `p`，下注額為 `b`：
1. **最佳詐唬佔下注範圍比例**（bluff fraction，即讓對手對跟注無差異）：
   `bluff_fraction = b / (p + 2b)`（對下注範圍中「詐唬牌」所佔的比例，不是對價值牌的比）。
2. **價值：詐唬 比例**：`bluffs : value = b : (p + b)`；即給定價值組合數 `v`，詐唬組合數 `x = v × b / (p + b)`。
3. **MDF（最小防守頻率）**：`MDF = p / (p + b)`。（防守者至少要繼續這麼多比例的範圍，詐唬才無法自動獲利。）
4. 常用下注尺寸對照表（程式需驗證）：

| 下注（佔底池） | b/p | bluff_fraction | bluffs:value | MDF |
|---|---|---|---|---|
| 33% | 0.33 | 0.33/(1+0.67)= 20.0% | 1 : 4 | 75.0% |
| 50% | 0.5 | 0.5/2 = 25.0% | 1 : 3 | 66.7% |
| 66.7% | 0.667 | 28.6% | 2 : 5 | 60.0% |
| 75% | 0.75 | 0.75/2.5 = 30.0% | 3 : 7 | 57.1% |
| 100% | 1 | 33.3% | 1 : 2 | 50.0% |
| 150% | 1.5 | 1.5/4 = 37.5% | 3 : 5 | 40.0% |

5. **NL2 剝削修正（重要）**：公式是「對手最佳防守」的基準；NL2 對手多半**過度跟注、河牌很少詐唬**：
   - 對跟注站：詐唬比例 **降到 0%**（只下注價值，且價值範圍放寬、尺寸偏大）。
   - 對會過度棄牌的 nit（見 L8）：詐唬比例可提高到基準的 1.5 倍（例：基準 25% → 約 35%）。
   - 面對下注：NL2 對手河牌大注多為價值 → 抓詐唬（bluff-catch）要比 MDF 更緊（見 L7）。

**題型**
| 代碼 | 題型 | type | time_limit_s | 容許誤差 |
|---|---|---|---|---|
| L6-A | 給下注尺寸，填最佳詐唬比例 % | `numeric` | 20 | ±1pp |
| L6-B | 給下注尺寸，填 MDF % | `numeric` | 20 | ±1pp |
| L6-C | 給價值組合數與尺寸，填需要的詐唬組合數 | `numeric` | 25 | ±0.5 組合 |
| L6-D | 對指定對手類型，詐唬頻率怎麼調整 | `single_choice` | 20 | 無 |

**答案鍵**：L6-A `b/(p+2b)×100`；L6-B `p/(p+b)×100`；L6-C `v×b/(p+b)`；L6-D 查 L8 剝削表（`nit → increase`、`tag → baseline`、`lag → lower`、`station → zero`、`maniac → zero`）。

**錯誤講解模板**
- `L6.bluff.wrong`：「下注 {b}（底池 {p}）：詐唬佔下注範圍 = b ÷ (p + 2b) = {b} ÷ ({p} + 2×{b}) = **{ans}%**。這樣對手跟注與棄牌的期望值剛好相同。」
- `L6.mdf.wrong`：「MDF = p ÷ (p + b) = {p} ÷ ({p} + {b}) = **{ans}%**。你下注越大，對手可以棄牌的比例越高。」
- `L6.combos.wrong`：「詐唬組合 = 價值組合 × b ÷ (p + b) = {v} × {b} ÷ ({p} + {b}) = **{ans}**。」
- `L6.exploit.wrong`：「對 {villain_type_zh}：{exploit_zh}。」

**範例題**
```json
[
  {
    "id": "L6-A-0001", "level": 6, "type": "numeric", "unit": "percent", "time_limit_s": 20, "difficulty": 1,
    "stem": {"pot": 1.0, "bet": 0.6667},
    "prompt_zh": "你在河牌下注 2/3 底池。理論上你的下注範圍中詐唬應佔多少 %？",
    "answer": {"kind": "numeric", "value": 28.6, "tolerance": 1.0},
    "explain": {"template_id": "L6.bluff.wrong", "vars": {"b": 0.6667, "p": 1.0, "ans": 28.6}}
  },
  {
    "id": "L6-B-0001", "level": 6, "type": "numeric", "unit": "percent", "time_limit_s": 20, "difficulty": 1,
    "stem": {"pot": 1.0, "bet": 0.5},
    "prompt_zh": "對手對你下注半個底池。你的最小防守頻率（MDF）是多少 %？",
    "answer": {"kind": "numeric", "value": 66.7, "tolerance": 1.0},
    "explain": {"template_id": "L6.mdf.wrong", "vars": {"b": 0.5, "p": 1.0, "ans": 66.7}}
  },
  {
    "id": "L6-C-0001", "level": 6, "type": "numeric", "unit": "combos", "time_limit_s": 25, "difficulty": 2,
    "stem": {"value_combos": 9, "pot": 1.0, "bet": 1.0},
    "prompt_zh": "河牌你要下注一個底池，你有 9 個價值組合。理論上要配幾個詐唬組合？",
    "answer": {"kind": "numeric", "value": 4.5, "tolerance": 0.5},
    "explain": {"template_id": "L6.combos.wrong", "vars": {"v": 9, "b": 1.0, "p": 1.0, "ans": 4.5}}
  }
]
```

---

### L7 — 河牌決策（薄價值、抓詐唬、阻擋牌）

**規則（機器可判）**

1. **薄價值下注**（你有中等強度的牌，被跟注時是否仍領先）：
   - 題目提供 `p_better_when_called`（被跟注時你贏的機率，0–1）。
   - `p < 0.55` → 答案 `check`；`0.55 ≤ p < 0.70` → `bet_small`（約 33% 底池）；`p ≥ 0.70` → `bet_big`（約 66% 底池）。
   - 例外：對手是 nit（L8）→ nit 只會用強牌跟注，`p_better_when_called` 通常很低；題目資料已直接反映，無需另算。
2. **抓詐唬（bluff-catch）**：題目提供底池 `P`（下注前）、對手下注 `B`、`villain_bluff_pct`（該對手此線的詐唬比例估計，0–100）：
   - `required_pct = B / (P + 2B) × 100`。
   - `villain_bluff_pct ≥ required_pct` → `call`，否則 `fold`。
   - NL2 預設：若題目沒給 bluff 估計，**河牌面對大注（≥ 66% 底池）或加注，預設為價值**（`villain_bluff_pct = 10`）。
3. **阻擋牌詐唬選擇**：題目給出 3–4 個候選手牌，每個附有 `blocks_value`（阻擋對手價值牌的數量等級 0–3）、`blocks_folds`（阻擋對手會棄牌的牌的等級 0–3，越高越糟）、`has_showdown`（是否有攤牌價值，true 則不適合當詐唬）。
   - `score = blocks_value − blocks_folds`；排除 `has_showdown == true` 者；選 score 最大者（題目資料保證唯一）。
4. **河牌價值／詐唬一般規則**：只用你期待「被較差牌跟注」的牌下注價值；有攤牌價值的中等牌過牌；對跟注站不詐唬。

**題型**
| 代碼 | 題型 | type | time_limit_s |
|---|---|---|---|
| L7-A | 薄價值：check / bet_small / bet_big | `single_choice` | 20 |
| L7-B | 抓詐唬：call / fold（給 P、B、對手詐唬估計） | `single_choice` | 20 |
| L7-C | 阻擋牌：選最佳詐唬牌 | `single_choice` | 25 |
| L7-D | 計算題：算 required_pct | `numeric`（±1pp） | 20 |

**錯誤講解模板**
- `L7.thin.wrong`：「被跟注時你領先的機率約 {p}%（{threshold_text}），所以應該 **{correct_zh}**。」，`threshold_text`：「低於 55% → 過牌」「55%–70% → 小注薄價值」「70% 以上 → 大注價值」。
- `L7.bluffcatch.wrong`：「面對 {B}（底池 {P}），需要對手詐唬 ≥ {required_pct}% 才能跟注；估計他只有 {bluff_pct}% → **{correct_zh}**。NL2 的河牌大注多半是價值，不要用抓詐唬去付錢。」
- `L7.blocker.wrong`：「好的詐唬牌要：沒有攤牌價值、擋住對手的價值牌（例如持有堅果同花的 A）、並且不擋住對手會棄牌的牌。{best_zh} 的阻擋分數最高（{score}）。」

**範例題**
```json
[
  {
    "id": "L7-A-0001", "level": 7, "type": "single_choice", "time_limit_s": 20, "difficulty": 2,
    "stem": {"board": ["Ks", "8d", "4c", "2h", "9c"], "hero_cards": ["Kh", "Jd"], "villain_type": "station", "p_better_when_called": 0.62, "pot_bb": 18},
    "prompt_zh": "河牌 K♠8♦4♣2♥9♣，你拿 K♥J♦（頂對），對手是跟注站，先過牌給你。你估計被跟注時有 62% 領先。怎麼做？",
    "options": [{"key": "check", "label_zh": "過牌"}, {"key": "bet_small", "label_zh": "下注約 33% 底池"}, {"key": "bet_big", "label_zh": "下注約 66% 底池"}],
    "answer": {"kind": "exact", "value": "bet_small"},
    "explain": {"template_id": "L7.thin.wrong", "vars": {"p": 62, "correct_zh": "小注薄價值"}}
  },
  {
    "id": "L7-B-0001", "level": 7, "type": "single_choice", "time_limit_s": 20, "difficulty": 2,
    "stem": {"pot_before_bet_bb": 20, "bet_bb": 15, "villain_bluff_pct": 18, "hero_hand_desc": "頂對較弱踢腳"},
    "prompt_zh": "河牌底池 20bb，鬆被動對手忽然下注 15bb（75% 底池）。你估計他此線詐唬 18%。你有頂對弱踢腳。怎麼做？",
    "options": [{"key": "call", "label_zh": "跟注"}, {"key": "fold", "label_zh": "棄牌"}],
    "answer": {"kind": "exact", "value": "fold", "required_pct": 30.0},
    "explain": {"template_id": "L7.bluffcatch.wrong", "vars": {"B": 15, "P": 20, "required_pct": 30.0, "bluff_pct": 18, "correct_zh": "棄牌"}}
  },
  {
    "id": "L7-C-0001", "level": 7, "type": "single_choice", "time_limit_s": 25, "difficulty": 3,
    "stem": {"board": ["Ah", "Th", "6h", "2c", "9d"], "villain_value": "對手的價值範圍主要是紅心同花（尤其帶 K♥、Q♥、J♥）", "candidates": [
      {"key": "a", "cards": ["Kh", "3c"], "blocks_value": 2, "blocks_folds": 0, "has_showdown": false},
      {"key": "b", "cards": ["Kd", "Qd"], "blocks_value": 0, "blocks_folds": 1, "has_showdown": false},
      {"key": "c", "cards": ["9c", "9s"], "blocks_value": 0, "blocks_folds": 0, "has_showdown": true},
      {"key": "d", "cards": ["Js", "Qs"], "blocks_value": 0, "blocks_folds": 1, "has_showdown": false}]},
    "prompt_zh": "河牌 A♥T♥6♥2♣9♦，場上三張紅心。你想詐唬，哪一手最適合？",
    "options": [{"key": "a", "label_zh": "K♥3♣"}, {"key": "b", "label_zh": "K♦Q♦"}, {"key": "c", "label_zh": "9♣9♠"}, {"key": "d", "label_zh": "J♠Q♠"}],
    "answer": {"kind": "exact", "value": "a", "score": 2},
    "explain": {"template_id": "L7.blocker.wrong", "vars": {"best_zh": "K♥3♣（擋住 K♥ 同花）", "score": 2}}
  }
]
```


---

### L8 — NL2 對手類型與剝削

**HUD 指標**：`VPIP`（自願入池 %）、`PFR`（翻前加注 %）、`3bet`（翻前 3bet %）、`hands`（樣本手數）。差距 `gap = VPIP − PFR`（越大越被動）。

**分類函式 `classify_player(vpip, pfr, threebet, hands)`**（依序判斷，第一個成立者為結果）：
1. `hands < 30` → `unknown`（樣本不足，一律視為鬆被動玩家處理）。
2. `vpip ≥ 35` 且 `pfr ≥ 25` → `maniac`。
3. `vpip ≥ 26` 且 `gap ≥ 14` → `station`（跟注站／鬆被動）。
4. `vpip ≤ 14` → `nit`。
5. `vpip ≥ 24` 且 `pfr ≥ 17` → `lag`。
6. `15 ≤ vpip ≤ 23` 且 `pfr ≥ 12` 且 `gap ≤ 8` → `tag`。
7. 其他 → `unclassified`（視為 TAG 但價值下注更薄；題庫不出此類）。

**3bet 旗標**（獨立於類型，`hands ≥ 30` 才適用）：`threebet ≥ 9` → `3bet_heavy`；`threebet ≤ 2` → `3bet_rare`；其餘無旗標。

**剝削表**（`EXPLOIT_TABLE`，講解與 L6/L8 答案鍵共用）：

| 類型 | 典型數字 | 翻前 | 翻後 | 詐唬 | 抓詐唬 / 防守 |
|---|---|---|---|---|---|
| `nit` | VPIP ≤14，3bet ≤3 | 在 CO/BTN/SB 多偷盲；他們開池、3bet 時幾乎只有強牌 → 只拿 QQ+/AK 繼續 | 他們下注/加注＝強牌，棄牌；他們過牌時多 c-bet | 詐唬頻率提高（基準 ×1.5） | 面對他們的河牌大注一律棄牌（除非堅果） |
| `tag` | VPIP 15–23，PFR 12–19 | 照基準範圍；避免和他們打大底池邊緣牌 | 價值下注 2–3 條街；詐唬維持基準 | 基準 | 依 L7 公式 |
| `lag` | VPIP ≥24，PFR ≥17，3bet 7–11 | 用價值 3bet（QQ+/AK/AQ）懲罰；跟注更多強牌；被 3bet 時多跟注、少 4bet 詐唬 | 抓詐唬更寬（他們詐唬多）；過牌-跟注 | 少詐唬（他們不輕易棄牌） | 比 MDF 更寬跟注 |
| `station` | VPIP ≥26，gap ≥14（如 40/8） | 對他們的 limp 用 iso-raise；加寬 3bet 價值（TT+/AJs+/AQo+） | **價值下注更薄更大**（頂對、第二對也值三條街）；不要慢打強牌 | **不詐唬（0%）** | 他們加注/大注＝強牌，棄牌 |
| `maniac` | VPIP ≥35，PFR ≥25，3bet ≥10 | 收緊；用 QQ+/AK 做價值 3bet 並孤立他；不用 A5s 詐唬 3bet | 讓他自己詐唬：用中強牌跟注到底（過牌-跟注）；價值下注用大尺寸 | **不詐唬**（他們不棄牌） | 比 MDF 更寬跟注；不要被他的大注嚇走中強牌 |

**題型**
| 代碼 | 題型 | type | time_limit_s |
|---|---|---|---|
| L8-A | 給 HUD（VPIP/PFR/3bet/手數）→ 分類 | `single_choice` | 15 |
| L8-B | 對指定類型 → 選最佳剝削 | `single_choice` | 20 |
| L8-C | 給 3bet% → 旗標與翻前應對 | `single_choice` | 15 |
| L8-D | 對指定類型，詐唬頻率應該 `increase / baseline / zero` | `single_choice` | 15 |

**答案鍵**：L8-A 用 `classify_player`；L8-B/C/D 查 `EXPLOIT_TABLE`（程式內以結構化資料存放：`{type: {preflop, postflop, bluff: increase|baseline|lower|zero, bluffcatch: tighter|baseline|wider}}`）。對應：`nit.bluff=increase, tag.bluff=baseline, lag.bluff=lower, station.bluff=zero, maniac.bluff=zero`；`nit.bluffcatch=tighter, tag=baseline, lag=wider, station=tighter, maniac=wider`。

**錯誤講解模板**
- `L8.classify.wrong`：「VPIP {vpip} / PFR {pfr}（gap {gap}）{reason_zh} → **{type_zh}**。」，`reason_zh` 依判斷順序給出命中的條件，例如「VPIP ≥26 且 gap ≥14」。
- `L8.exploit.wrong`：「對 {type_zh}：{exploit_zh}。你選的做法 {why_bad}。」
- `L8.bluff.wrong`：「對 {type_zh}，詐唬頻率應 **{bluff_zh}**：{reason}」，`reason`：station/maniac →「他們幾乎不棄牌，詐唬是白送錢」；nit →「他們只用強牌繼續，棄牌多，詐唬更有利」。

**範例題**
```json
[
  {
    "id": "L8-A-0001", "level": 8, "type": "single_choice", "time_limit_s": 15, "difficulty": 1,
    "stem": {"vpip": 40, "pfr": 8, "threebet": 2, "hands": 120},
    "prompt_zh": "HUD：VPIP 40 / PFR 8 / 3bet 2（120 手）。這是哪一類玩家？",
    "options": [{"key": "nit", "label_zh": "Nit"}, {"key": "tag", "label_zh": "TAG"}, {"key": "lag", "label_zh": "LAG"}, {"key": "station", "label_zh": "跟注站"}, {"key": "maniac", "label_zh": "Maniac"}],
    "answer": {"kind": "exact", "value": "station", "answer_fn": "classify_player"},
    "explain": {"template_id": "L8.classify.wrong", "vars": {"vpip": 40, "pfr": 8, "gap": 32, "reason_zh": "命中第 3 條（VPIP ≥26 且 gap ≥14）", "type_zh": "跟注站"}}
  },
  {
    "id": "L8-B-0001", "level": 8, "type": "single_choice", "time_limit_s": 20, "difficulty": 2,
    "stem": {"villain_type": "station", "situation": "river_thin_value", "hero_hand": "頂對中等踢腳"},
    "prompt_zh": "對手是跟注站，河牌你有頂對中等踢腳，他先過牌。最佳做法？",
    "options": [{"key": "a", "label_zh": "過牌，怕被加注"}, {"key": "b", "label_zh": "下注取薄價值"}, {"key": "c", "label_zh": "過牌後打算詐唬下一手"}, {"key": "d", "label_zh": "用空氣牌詐唬他"}],
    "answer": {"kind": "exact", "value": "b"},
    "explain": {"template_id": "L8.exploit.wrong", "vars": {"type_zh": "跟注站", "exploit_zh": "價值下注更薄更大，不詐唬", "why_bad": "放過了他會用較差牌付錢的機會"}}
  },
  {
    "id": "L8-D-0001", "level": 8, "type": "single_choice", "time_limit_s": 15, "difficulty": 1,
    "stem": {"villain_type": "nit"},
    "prompt_zh": "對手是 nit（VPIP 12 / PFR 10）。你的詐唬頻率相對基準應該？",
    "options": [{"key": "increase", "label_zh": "提高"}, {"key": "baseline", "label_zh": "照基準"}, {"key": "lower", "label_zh": "降低"}, {"key": "zero", "label_zh": "不詐唬"}],
    "answer": {"kind": "exact", "value": "increase"},
    "explain": {"template_id": "L8.bluff.wrong", "vars": {"type_zh": "nit", "bluff_zh": "提高", "reason": "他們只用強牌繼續，棄牌多，詐唬更有利"}}
  }
]
```

---

### L9 — 資金管理與 Tilt 控制

**定義**：`BI`（buy-in）= 該級別 100bb 的美元金額（NL2=$2、NL5=$5、NL10=$10、NL25=$25）。`BR` = 專用撲克資金（美元）。`BI_count = BR / BI`。

**資金管理規則（`bankroll_decision(br, stake, hands_at_stake)`）**
1. **留在原級別**：`BI_count(stake) ≥ 30`（建議 40–50）。NL2 → 最少 $60，建議 $80–$100。
2. **升級（move up）**：同時滿足 `BR / BI(next) ≥ 50`、`hands_at_stake ≥ 10000`。例：NL2→NL5 需 BR ≥ $250。
3. **降級（move down）**：`BI_count(stake) < 30` → 降一級（需 `BI_count` 回到 ≥ 40 才再升）。升級後前 5,000 手的「試水期」，降級門檻提高為 `< 40` BI（保護機制）。
4. **崩盤保護**：`BI_count < 15` → 降兩級或暫停，**不要補錢**再打同級別（不使用生活費）。
5. 回傳值：`stay / move_up / move_down`。優先順序：降級條件 > 升級條件 > 留在原級別。

**Tilt 控制規則**
1. **停損（stop-loss）**：單一場次輸掉 ≥ 3 BI（NL2 = $6）→ 立即結束場次；單日輸 ≥ 5 BI → 當日不再打。
2. **補買限制**：同一場次最多補買 1 次；補買前必須先過 tilt 檢核表。
3. **時間**：連續打 90 分鐘休息 10 分鐘；單場最長 3 小時。
4. **桌數**：NL2 上限由使用者設定，預設 ≤ 4 桌（先用少桌練品質）。
5. **檢核表** `tilt_checklist`（每次開打前、輸掉 1 BI 後、以及連輸時各做一次）：

| # | 檢核項目 | 嚴重度 |
|---|---|---|
| 1 | 睡眠少於 6 小時 | normal |
| 2 | 剛輸大鍋，想「立刻贏回來」 | **critical** |
| 3 | 本場已輸 ≥ 2 BI 仍想繼續加碼 | **critical** |
| 4 | 玩得比平常鬆（實際 VPIP 超過目標 +5） | normal |
| 5 | 喝酒或情緒激動 | normal |
| 6 | 這筆錢是生活費／急用的錢（scared money） | **critical** |
| 7 | 開桌數超過自己能看清楚的數量 | normal |
| 8 | 在聊天室罵人／抱怨運氣 | normal |
| 9 | 已連續打超過 90 分鐘沒休息 | normal |

6. **判定函式 `tilt_decision(checked_items)`**：若包含任一 `critical` → `stop`；否則若勾選數 ≥ 2 → `stop`；勾選數 = 1 → `break`（休息 10 分鐘並減半桌數）；勾選數 = 0 → `continue`。

**題型**
| 代碼 | 題型 | type | time_limit_s |
|---|---|---|---|
| L9-A | 計算 BI 數（BR÷BI） | `numeric`（容許 0.5） | 20 |
| L9-B | 資金決策：stay / move_up / move_down | `single_choice` | 25 |
| L9-C | 停損決策：continue / break / stop（給輸贏金額與情境） | `single_choice` | 20 |
| L9-D | 檢核表：勾出情境中存在的 tilt 訊號（複選） | `multi_select` | 30 |

**答案鍵**：L9-A `BR/BI`；L9-B `bankroll_decision`；L9-C 以停損規則（單場 ≥3 BI → stop）與 `tilt_decision`；L9-D 集合需完全相等。

**錯誤講解模板**
- `L9.bi.wrong`：「{br} ÷ {bi} = **{ans}** 個 BI。」
- `L9.bankroll.wrong`：「你有 {bi_count} BI（{br}÷{bi}）。規則：留在原級別需 ≥30 BI；升級需下一級 ≥50 BI 且在本級打滿 10,000 手；低於 30 BI 要降級。→ **{correct_zh}**。」
- `L9.stoploss.wrong`：「本場已輸 {loss_bi} BI（≥3 BI 觸發停損）／你勾選了 {critical_hits}。→ **{correct_zh}**。繼續打只會用情緒決策，期望值更差。」
- `L9.checklist.wrong`：「漏勾：{missed}；多勾：{extra}。」

**範例題**
```json
[
  {
    "id": "L9-B-0001", "level": 9, "type": "single_choice", "time_limit_s": 25, "difficulty": 2,
    "stem": {"br": 260, "stake": "NL2", "hands_at_stake": 12000},
    "prompt_zh": "你的撲克資金 $260，目前打 NL2（1BI=$2），已打 12,000 手。依規則該怎麼做？",
    "options": [{"key": "stay", "label_zh": "留在 NL2"}, {"key": "move_up", "label_zh": "升到 NL5"}, {"key": "move_down", "label_zh": "降級"}],
    "answer": {"kind": "exact", "value": "move_up", "answer_fn": "bankroll_decision"},
    "explain": {"template_id": "L9.bankroll.wrong", "vars": {"br": 260, "bi": 2, "bi_count": 130, "correct_zh": "升到 NL5（$260 ÷ $5 = 52 BI ≥ 50，且已打 ≥10,000 手）"}}
  },
  {
    "id": "L9-C-0001", "level": 9, "type": "single_choice", "time_limit_s": 20, "difficulty": 1,
    "stem": {"session_result_usd": -6.5, "stake": "NL2", "mood": "想把輸的贏回來"},
    "prompt_zh": "NL2 本場輸了 $6.5（3.25 BI），你想把輸的贏回來。該怎麼做？",
    "options": [{"key": "continue", "label_zh": "繼續"}, {"key": "break", "label_zh": "休息 10 分鐘再回來"}, {"key": "stop", "label_zh": "結束本場"}],
    "answer": {"kind": "exact", "value": "stop"},
    "explain": {"template_id": "L9.stoploss.wrong", "vars": {"loss_bi": 3.25, "critical_hits": "第 2、3 項（想立刻贏回、已輸 ≥2 BI 仍想繼續）", "correct_zh": "結束本場"}}
  },
  {
    "id": "L9-D-0001", "level": 9, "type": "multi_select", "time_limit_s": 30, "difficulty": 2,
    "stem": {"scenario_zh": "你昨晚只睡 4 小時，今天開了 6 桌，剛輸掉一手大鍋後在聊天室抱怨「又被 bad beat」，這是你這個月要繳房租的錢。"},
    "prompt_zh": "勾出情境中出現的 tilt 訊號。",
    "options": [{"key": "1", "label_zh": "睡眠少於 6 小時"}, {"key": "2", "label_zh": "想立刻贏回來"}, {"key": "6", "label_zh": "生活費／急用的錢"}, {"key": "7", "label_zh": "開桌數太多"}, {"key": "8", "label_zh": "聊天室抱怨運氣"}, {"key": "9", "label_zh": "連續打超過 90 分鐘"}],
    "answer": {"kind": "set", "value": ["1", "6", "7", "8"]},
    "explain": {"template_id": "L9.checklist.wrong", "vars": {"missed": "", "extra": ""}}
  }
]
```
> L9-D-0001 說明：情境沒有說「想立刻贏回來」，也沒說連續打超過 90 分鐘，所以正確集合為 {1, 6, 7, 8}。含 critical 項 #6 → `tilt_decision = stop`。


---

## 5. 通關與進階標準

### 5.1 通關條件（每關）

「近 50 題」= 該關最近 50 次作答（滑動視窗，需至少 50 次且至少 40 題不同題目）。逾時算錯。

| 關卡 | 通關條件（全部都要滿足） | 單題時限 | 另外的限制 |
|---|---|---|---|
| L1 | ① L1-A/L1-E 近 50 題 **≥95%**；② 5 個位置（UTG/HJ/CO/BTN/SB）的矩陣題**各自連續 2 次通過**（錯 ≤3 格且全為邊緣格）；③ L1-A 平均答題時間 ≤ 6 秒 | 見第 4 章 | 每個位置的單手題至少出現 10 題 |
| L2 | ① L2-A～D 近 50 題 **≥90%**；② `BB_vs_BTN` 矩陣通過 1 次（錯 ≤3 格且全為邊緣格）；③ 面對 3bet / 4bet 類題各 ≥ 10 題且各 ≥ 85% | 見第 4 章 | 3bet 尺寸題 ≥ 8 題 |
| L3 | 近 50 題 **≥90%**；IP 與 OOP 題各 ≥ 85%；跟注站題 ≥ 85% | 15 秒 | 五種牌面至少各出現 4 題 |
| L4 | 近 50 題 **≥90%**；L4-C（範圍優勢）≥ 85% | 8–12 秒 | 13 個對照表牌面必須全部出現過 |
| L5 | 近 50 題 **≥90%**；L5-A（底池賠率）≥ 95% | 20–30 秒 | 各題型至少 6 題 |
| L6 | 近 50 題 **≥90%**；L6-A、L6-B 皆 ≥ 90% | 20–25 秒 | 6 種常用尺寸都要出現 |
| L7 | 近 50 題 **≥90%**；L7-B（抓詐唬）≥ 90% | 20–25 秒 | 各題型至少 8 題 |
| L8 | 近 50 題 **≥90%**；L8-A（分類）≥ 95% | 15–20 秒 | 5 種類型都要出現至少 6 題 |
| L9 | 近 50 題 **≥90%**；L9-C、L9-D（停損／檢核）**100%** 答對最近 10 題 | 20–30 秒 | 涵蓋 L9 全部題型 |

### 5.2 進階標準（星級，不影響解鎖）

| 等級 | 條件 |
|---|---|
| 銅（Bronze） | 通過 5.1 |
| 銀（Silver） | 近 100 題 ≥ 95%，且平均答題時間 ≤ 該題時限的 70% |
| 金（Gold） | 近 100 題 ≥ 98%，平均答題時間 ≤ 時限的 50%，且間隔 ≥ 7 天後的複習 20 題仍 ≥ 95% |

### 5.3 退步與複習

- 通過後，若某關近 20 題準確率 < 80%，該關標記為 `needs_review`（不鎖後面關卡，但儀表板亮提示，並在每日練習中插入 10 題該關複習）。
- 距離上次練習某關 ≥ 14 天 → 自動出 10 題熱身題，< 8 對則 `needs_review`。
- 若某關已作答 ≥ 100 題但近 50 題 < 70%，提示重看該關教學頁（`lesson_id`），不鎖關。

### 5.4 總體「準備好上 NL2」標準

全部都滿足才顯示「NL2 Ready」徽章：
1. **L1–L9 全部通過**（至少銅）。
2. **結業考**：100 題混合，題數配置：L1 15、L2 15、L3 10、L4 8、L5 12、L6 10、L7 12、L8 10、L9 8。條件：
   - 總體 **≥88%**；
   - 每個關卡區塊 **≥80%**；
   - L1、L2 區塊 **≥90%**；
   - 使用各題原本的時限，逾時算錯。
   - 不及格可重考，但同一組題 24 小時內不重複出現。
3. **模擬對局**：300 手（對腳本化 NL2 對手：跟注站、nit、TAG、LAG、maniac 混合，每桌 5 位對手）。評分只看「有範圍表／規則可判斷的決策點」（翻前 RFI、3bet、面對 3bet、翻牌 c-bet、河牌薄價值/抓詐唬）。**決策符合率 ≥ 85%**。（籌碼輸贏只顯示，不作為通過條件，避免變異影響。）
4. **實戰起步守則（使用者自填、遊戲內顯示檢核表）**：
   - 資金 ≥ 30 BI（NL2 ≥ $60，建議 $80–$100）。
   - 已設定單場停損 3 BI、單日 5 BI。
   - 前 5,000 手實戰後，自報 HUD：`VPIP 22–27、PFR 17–22、VPIP−PFR ≤ 7、3bet 5–8%`；超出範圍時，遊戲提示回到 L1/L2 複習。（此區間為 6-max NL2 的一般參考值，非本範圍表的精確計算結果。）

---

## 6. 資料結構與進度模型

### 6.1 題目 JSON Schema（建議）

```json
{
  "id": "string, 唯一，格式 L{level}-{typeLetter}-{4位數}",
  "level": "int 1..9",
  "type": "single_choice | multi_select | numeric | matrix_click | ordering | checklist",
  "difficulty": "int 1..3",
  "tags": ["string"],
  "time_limit_s": "int",
  "stem": "object，題目變數（位置、手牌、牌面、數字…），欄位依關卡不同，見第 4 章",
  "prompt_zh": "string，顯示給學習者的題目",
  "options": [{"key": "string", "label_zh": "string"}],
  "codes_allowed": ["string, 只用於 matrix_click"],
  "unit": "percent | bb | combos | none（numeric 用）",
  "answer": {
    "kind": "exact | set | numeric | matrix | order",
    "value": "any（exact: 單一 key；set: key 陣列；numeric: 數字；order: key 陣列）",
    "range_ref": "string，可選。若有，答案由 ranges.json 的該範圍＋stem.hand 決定（matrix 則整張比對）",
    "answer_fn": "string，可選。classify_board | range_advantage | classify_player | bankroll_decision | classify_hand | cbet_table",
    "tolerance": "number，可選。numeric 的絕對容許誤差",
    "tolerance_rel": "number，可選。相對容許誤差，取兩者較寬者"
  },
  "grading": {"max_wrong_cells": 3, "wrong_must_be_borderline": true},
  "explain": {"template_id": "string，見第 4 章", "vars": "object"},
  "lesson_id": "string，可選，錯太多時導向的教學頁"
}
```

- 若 `answer.range_ref` 與 `answer_fn` 同時存在，**以 `answer_fn` / `range_ref` 計算出的結果為準**，`answer.value` 僅作為審核檢查用（兩者不一致時，題庫載入需報錯）。
- 題庫載入時必須跑**一致性檢查**：每個有 `range_ref` 的題目，`answer.value` 要等於查表結果。

### 6.2 範圍檔 `ranges.json` 結構

```json
{
  "version": "1.0",
  "rank_order": "AKQJT98765432",
  "matrix_layout": "row i, col j; i==j pair; i<j suited; i>j offsuit",
  "ranges": {
    "RFI_UTG": {
      "desc": "string",
      "actions": {"R": ["77", "88", "..."]},
      "combos": {"R": 176},
      "pct": {"R": 13.3},
      "total_pct": 13.3,
      "matrix": [["R","R","..."], "...13 列，每列 13 格..."],
      "borderline": ["JTs", "..."]
    }
  }
}
```

> 以 `ranges.json` 為準；本節僅示意結構。`total_pct` 為所有非 F 動作的百分比總和。

### 6.3 作答紀錄

```json
{
  "attempt_id": "uuid",
  "user_id": "string",
  "question_id": "string",
  "level": 4,
  "ts": "2026-12-06T16:30:00+08:00",
  "response": "any",
  "correct": true,
  "score": 1.0,
  "response_time_ms": 5400,
  "timeout": false,
  "cell_accuracy": null,
  "tags": ["range_ref:RFI_UTG", "hand:KQo", "borderline:true"]
}
```

### 6.4 進度模型

```json
{
  "user_id": "string",
  "levels": {
    "1": {"status": "locked|unlocked|passed|needs_review", "rolling50": ["0/1 最近 50 次結果"], "accuracy50": 0.0, "avg_time_ratio": 0.0, "stars": "none|bronze|silver|gold", "per_tag_accuracy": {"RFI_UTG": 0.0}, "matrix_passes": {"UTG": 0, "HJ": 0, "CO": 0, "BTN": 0, "SB": 0}},
    "2": {}
  },
  "leitner": {"RFI_UTG|KQo": {"box": 1, "due": "2026-12-07"}},
  "exam": {"best": null, "attempts": 0},
  "sim": {"best_agreement": null},
  "ready_badge": false
}
```

**計分規則（簡單版）**
- 每題 `score`：對=1、錯=0（`matrix_click` 另存 `cell_accuracy`，是否「對」依 2.2）。
- `accuracy50 = sum(score of last 50) / 50`。
- `avg_time_ratio = mean(response_time / time_limit)`（逾時以 1.0 計）。
- 解鎖：`accuracy50`、各子條件符合 5.1 → `status = passed`，下一關 `unlocked`。
- **XP（純鼓勵用，不影響解鎖）**：對一題 +10 XP，連對 5 題額外 +10；難度 2 ×1.5、難度 3 ×2；逾時 0 XP。

**Leitner 間隔複習（L1、L2 的單手題用）**
- 每個 `(range_ref, hand)` 有 `box ∈ {1..5}`；間隔天數 `[1, 3, 7, 14, 30]`。
- 答對 → `box = min(5, box+1)`；答錯 → `box = 1`。
- 每日練習抽題：60% 當前關新題／弱點題、30% 到期複習題、10% 前面關卡弱點題（準確率最低的 tag）。

**自動調整難度**：見 2.5。

### 6.5 評分函式（偽碼）

```python
def grade(q, resp):
    k = q["answer"]["kind"]
    if k == "exact":
        correct = (resp == resolve_answer(q))          # resolve_answer: answer_fn / range_ref 優先
    elif k == "set":
        correct = set(resp) == set(q["answer"]["value"])
    elif k == "order":
        correct = list(resp) == q["answer"]["value"]
    elif k == "numeric":
        a = q["answer"]["value"]
        tol = max(q["answer"].get("tolerance", 0), q["answer"].get("tolerance_rel", 0) * abs(a))
        correct = abs(normalize(resp, q.get("unit")) - a) <= tol
    elif k == "matrix":
        truth = ranges[q["answer"]["range_ref"]]["matrix"]
        wrong = [(i, j) for i in range(13) for j in range(13) if resp[i][j] != truth[i][j]]
        border = borderline_cells(truth)
        correct = len(wrong) <= q["grading"]["max_wrong_cells"] and all(c in border for c in wrong)
    if q.get("timeout"):
        correct = False
    return correct
```

---

## 7. 開發驗收測試清單（Definition of Done）

1. 載入 `ranges.json` 時，驗證：
   - 每個矩陣格與手牌清單一致（雙向）；
   - 每個範圍組合數與第 3.2 表一致；
   - `RFI_UTG ⊂ RFI_HJ ⊂ RFI_CO ⊂ RFI_BTN`；`RFI_SB ⊂ RFI_BTN`；
   - 同一範圍內無手牌出現在兩個動作。
2. 公式單測：
   - `required_equity(6,4)=28.57%`；`bluff_fraction(1,1)=33.33%`、`(1,0.5)=25%`；`MDF(1,0.5)=66.67%`；
   - 精確勝率：翻牌 9 outs = 34.97%；轉牌 8 outs = 17.39%；
   - `implied W`：`C=6, eq=8/46, pot_now=18` → `10.5`；`C=2.5, eq=0.118, pot_now=4` → `14.7`。
3. 分類函式單測：第 4 章 L4 的 13 個牌面對照表全部通過；L8 的 `classify_player` 對 `(40,8,2,120)=station`、`(12,10,2,100)=nit`、`(40,30,13,100)=maniac`、`(21,17,6,100)=tag`、`(27,21,9,100)=lag`。
4. 題庫一致性：所有範例題的 `answer.value` 與 `answer.range_ref/answer_fn` 結果一致。
5. UI：矩陣點選需支援手機（觸控滑動連續塗色），且每格顯示手牌名稱；顏色建議 R/3/4/5/C/F 各一色並附文字（色盲友善）。
6. 所有講解模板的變數都必須有值（缺值則視為錯誤，不能顯示 `{var}`）。

---

## 8. 版本備註與已知限制

- 本課程使用「純策略、可背誦」的簡化範圍，與 solver 的混合頻率不同；在 NL2 的鬆被動環境下通常已足夠獲利。
- 抽水數值以 N8 現況為準（見 0 章假設）。
- v1.0 不含：BB 對 UTG/HJ/CO 開池的範圍、HJ 面對 3bet、翻後轉牌圈策略。可在 v1.1 補充。
