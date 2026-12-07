/** 抽水假設，見課程規格第 0 章。實際以 N8 現況為準，此常數保留可調。 */
export const RAKE_PCT = 0.05;

/** 開池與加注尺寸，摘自課程規格第 0 章，不是自行推算的。 */
/** 非 SB 位置開池（規格：開局尺寸預設）。 */
export const OPEN_SIZE_NON_SB_BB = 2.5;
/** SB 開池（規格：開局尺寸預設；ranges.json 的 RFI_SB 說明亦寫 3bb）。 */
export const OPEN_SIZE_SB_BB = 3;
/** L1-E／第 0 章：iso-raise 為 4bb + 每位 limper 1bb。 */
export const ISO_BASE_BB = 4;
export const ISO_PER_LIMPER_BB = 1;
/** 3bet：有位置＝開池的 3 倍；沒位置＝4 倍。 */
export const THREE_BET_IP_MULT = 3;
export const THREE_BET_OOP_MULT = 4;
/** 4bet：有位置約 22bb、沒位置約 24bb（規格用「約」）；5bet＝全下。 */
export const FOUR_BET_IP_BB = 22;
export const FOUR_BET_OOP_BB = 24;
