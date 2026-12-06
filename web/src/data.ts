import rangesJson from '../../content/ranges/ranges.json';
import { loadRangeFile, type RangeFile } from '../../src/ranges';

/** 載入時跑一次第 7 章第 1 項的驗證；資料有誤就直接報錯，不讓錯的範圍出題。 */
export const RANGES: RangeFile = loadRangeFile(rangesJson as unknown);
