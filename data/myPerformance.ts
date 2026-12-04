// 個人業績資料 — 何季倫（Mars）
// 來源：farmlands/sales/ 週報，每月月底更新

export type DoctorEntry = {
  dept: string;   // 科別代號: GYN / GU / GS / ENT / TS / BS
  name: string;   // 醫師姓名
  qty: number;    // 使用數量
  note?: string;  // 備註（如「使用醫師待確認」），會顯示在學贊整理與業績頁
};

export type HospProdEntry = {
  name: string;
  category: string;
  qty: number;
  rev: number;
  weighted?: number;   // 加權業績（共跑醫院用；獨跑醫院由 salesHistory 比例換算，可不填）
  note?: string;       // 備註，例：發票日跟檔案月份不同時寫「10/13 發票」，業績頁品項旁會顯示
};

export type MonthPerf = {
  month: string;          // e.g. '2026-05'
  label: string;          // e.g. '5月'
  asOf?: string;          // 資料更新至 e.g. '2026-06-25'（未填代表整月已結算）
  revenue: number;
  weighted: number;
  byHospital: Record<string, number>;
  byCategory: Record<string, number>;
  byProduct: HospProdEntry[];
  hospitalProducts: Record<string, HospProdEntry[]>;
};

export const DEPT_LABEL: Record<string, string> = {
  GYN: '婦產科', GU: '泌尿科', GS: '一般外科',
  ENT: '耳鼻喉', TS: '胸腔外科', BS: '乳房外科',
};

export const CAT_ZH: Record<string, string> = {
  'Adhesion Prevention':  '防沾黏',
  'Hernia':               '疝氣',
  'Urinary Incontinence': '泌尿',
  'Hemostasis':           '止血',
};

// 四個品類色通過 dataviz 全配對檢核（worst CVD ΔE 8.9 / 一般視覺 19.9）。
// 止血原為 #3b82f6，與泌尿 #8b5cf6 一般視覺 ΔE 只有 12、色盲模擬 1.3（幾乎同色），
// 改為深藍 #0369a1 後才拉開；順便也和沙爾德聖的藍不再撞色。
export const CAT_COLOR: Record<string, string> = {
  'Adhesion Prevention':  '#10b981',
  'Hernia':               '#f59e0b',
  'Urinary Incontinence': '#8b5cf6',
  'Hemostasis':           '#0369a1',
};

// 產品群顯示順序（大類 → 小類），畫面一律照這個順序
export const CAT_DISPLAY_ORDER = ['Adhesion Prevention', 'Hernia', 'Urinary Incontinence', 'Hemostasis'] as const;

export const HOSP_COLOR: Record<string, string> = {
  '沙爾德聖': '#3b82f6',
  '台北醫學':  '#10b981',
  '恩主公':    '#f59e0b',
  '中心診所':  '#8b5cf6',
  '台北慈濟':  '#ef4444',
  '長庚土城':  '#c026d3',   // 原 #ec4899，與台北慈濟紅色一般視覺 ΔE 僅 11.4 難以分辨，改洋紅（ΔE 24.9）
  '宏恩醫療':  '#06b6d4',
  '輔大醫院':  '#65a30d',   // 2026-11 起新接
  '西園醫院':  '#92400e',
};

// 醫院顯示順序：相近色不相鄰（配色驗證 CVD 8.9 / 一般視覺 19.8 皆通過）
export const HOSP_ORDER = ['沙爾德聖', '台北醫學', '恩主公', '台北慈濟', '長庚土城', '宏恩醫療', '中心診所', '輔大醫院', '西園醫院'] as const;

// ── 2026 年月份資料 ────────────────────────────────────────────────────

export const MY_PERFORMANCE: MonthPerf[] = [
  {
    month: '2026-05',
    label: '5月',
    revenue: 531_765,
    weighted: 504_452,
    byHospital: {
      '沙爾德聖': 306_415,
      '台北醫學':  168_600,
      '恩主公':     37_750,
      '中心診所':   19_000,
    },
    byCategory: {
      'Adhesion Prevention':  349_200,
      'Urinary Incontinence':  91_201,
      'Hernia':                81_614,
      'Hemostasis':             9_750,
    },
    byProduct: [
      { name: '宮安康',          category: 'Adhesion Prevention',  qty: 30, rev: 336_200 },
      { name: 'IS-M1',           category: 'Urinary Incontinence', qty:  2, rev:  53_000 },
      { name: '3DMAX LIGHT',     category: 'Hernia',               qty:  8, rev:  52_000 },
      { name: 'P-STOP-8',        category: 'Urinary Incontinence', qty:  1, rev:  38_201 },
      { name: '塞納斯',           category: 'Adhesion Prevention',  qty:  1, rev:  13_000 },
      { name: '賀邁補',           category: 'Hernia',               qty: 14, rev:  13_814 },
      { name: '速巴定',           category: 'Hernia',               qty:  1, rev:   8_500 },
      { name: '止血顆粒 1g',      category: 'Hemostasis',           qty:  1, rev:   7_800 },
      { name: '3DMax',            category: 'Hernia',               qty:  1, rev:   7_300 },
      { name: '止血塗佈器 38cm',  category: 'Hemostasis',           qty:  1, rev:   1_950 },
    ],
    hospitalProducts: {
      '沙爾德聖': [
        { name: '宮安康',  category: 'Adhesion Prevention',  qty: 24, rev: 264_000 },
        { name: 'P-STOP-8', category: 'Urinary Incontinence', qty:  1, rev:  38_201 },
        { name: '賀邁補',  category: 'Hernia',               qty:  4, rev:   4_214 },
      ],
      '台北醫學': [
        { name: '宮安康',      category: 'Adhesion Prevention',  qty:  5, rev:  60_000 },
        { name: '3DMAX LIGHT', category: 'Hernia',               qty:  8, rev:  52_000 },
        { name: 'IS-M1',       category: 'Urinary Incontinence', qty:  2, rev:  53_000 },
        { name: '賀邁補',      category: 'Hernia',               qty:  3, rev:   3_600 },
      ],
      '恩主公': [
        { name: '宮安康',          category: 'Adhesion Prevention', qty:  1, rev:  12_200 },
        { name: '速巴定',           category: 'Hernia',              qty:  1, rev:   8_500 },
        { name: '止血顆粒 1g',      category: 'Hemostasis',          qty:  1, rev:   7_800 },
        { name: '3DMax',            category: 'Hernia',              qty:  1, rev:   7_300 },
        { name: '止血塗佈器 38cm',  category: 'Hemostasis',          qty:  1, rev:   1_950 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 1, rev: 13_000 },
        { name: '賀邁補', category: 'Hernia',              qty: 7, rev:  6_000 },
      ],
    },
  },
  {
    month: '2026-06',
    label: '6月',
    asOf: '2026-06-30',
    // 台北慈濟改列為共跑醫院（見 SHARED_PERFORMANCE），此處只含 Mars 獨跑醫院
    revenue: 508_559,
    weighted: 475_349,
    byHospital: {
      '沙爾德聖': 289_169,
      '恩主公':   114_550,
      '台北醫學':  63_000,
      '中心診所':  28_400,
      '宏恩醫療':  13_440,
    },
    byCategory: {
      'Adhesion Prevention': 376_200,
      'Hernia':              101_129,
      'Hemostasis':           31_230,
    },
    byProduct: [
      { name: '宮安康',           category: 'Adhesion Prevention', qty: 31, rev: 350_200 },
      { name: '塞納斯',            category: 'Adhesion Prevention', qty:  2, rev:  26_000 },
      { name: '速巴定',            category: 'Hernia',              qty:  3, rev:  24_724 },
      { name: '賀邁補',            category: 'Hernia',              qty: 29, rev:  22_805 },
      { name: '止血顆粒 1g',       category: 'Hemostasis',          qty:  2, rev:  15_080 },
      { name: '3DMax',             category: 'Hernia',              qty:  2, rev:  14_600 },
      { name: '止血顆粒 3g',       category: 'Hemostasis',          qty:  1, rev:  14_200 },
      { name: '3DMAX LIGHT',      category: 'Hernia',              qty:  6, rev:  39_000 },
      { name: '止血塗佈器 38cm',   category: 'Hemostasis',          qty:  1, rev:   1_950 },
    ],
    hospitalProducts: {
      '沙爾德聖': [
        { name: '宮安康',          category: 'Adhesion Prevention', qty: 23, rev: 253_000 },
        { name: '止血顆粒 3g',      category: 'Hemostasis',          qty:  1, rev:  14_200 },
        { name: '速巴定',           category: 'Hernia',              qty:  1, rev:   7_724 },
        { name: '止血顆粒 1g',      category: 'Hemostasis',          qty:  1, rev:   7_280 },
        { name: '賀邁補',          category: 'Hernia',              qty:  7, rev:   6_965 },
      ],
      '恩主公': [
        { name: '宮安康',          category: 'Adhesion Prevention', qty:  6, rev:  73_200 },
        { name: '速巴定',           category: 'Hernia',              qty:  2, rev:  17_000 },
        { name: '3DMax',            category: 'Hernia',              qty:  2, rev:  14_600 },
        { name: '止血顆粒 1g',      category: 'Hemostasis',          qty:  1, rev:   7_800 },
        { name: '止血塗佈器 38cm',  category: 'Hemostasis',          qty:  1, rev:   1_950 },
      ],
      '台北醫學': [
        { name: '3DMAX LIGHT', category: 'Hernia',              qty:  6, rev:  39_000 },
        { name: '宮安康',      category: 'Adhesion Prevention', qty:  2, rev:  24_000 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 2, rev: 26_000 },
        { name: '賀邁補', category: 'Hernia',              qty: 2, rev:  2_400 },
      ],
      '宏恩醫療': [
        { name: '賀邁補', category: 'Hernia', qty: 20, rev: 13_440 },
      ],
    },
  },
  {
    month: '2026-07',
    label: '7月',
    asOf: '2026-07-31',
    revenue: 818_653,
    weighted: 770_650,
    byHospital: {
      '沙爾德聖': 371_095,
      '台北醫學': 202_952,
      '恩主公':   101_606,
      '宏恩醫療':  76_800,
      '中心診所':  66_200,
    },
    byCategory: {
      'Adhesion Prevention': 468_400,
      'Hernia':              153_805,
      'Hemostasis':          128_470,
      'Urinary Incontinence': 67_978,
    },
    byProduct: [
      { name: '宮安康',         category: 'Adhesion Prevention',  qty: 29, rev: 326_600 },
      { name: '塞納斯',          category: 'Adhesion Prevention',  qty: 11, rev: 141_800 },
      { name: '3DMAX LIGHT',    category: 'Hernia',               qty: 17, rev: 110_500 },
      { name: '止血顆粒 3g',     category: 'Hemostasis',           qty:  5, rev:  72_800 },
      { name: 'P-STOP-8',       category: 'Urinary Incontinence', qty:  1, rev:  38_200 },
      { name: '止血顆粒 1g',     category: 'Hemostasis',           qty:  4, rev:  29_120 },
      { name: '止血顆粒 5g',     category: 'Hemostasis',           qty:  1, rev:  24_600 },
      { name: '凡萃拉',          category: 'Hernia',               qty:  1, rev:  20_130 },
      { name: 'IS-6',           category: 'Urinary Incontinence', qty:  2, rev:  19_852 },
      { name: '速巴定',          category: 'Hernia',               qty:  2, rev:  17_000 },
      { name: 'IS-1',           category: 'Urinary Incontinence', qty:  1, rev:   9_926 },
      { name: '賀邁補',          category: 'Hernia',               qty:  6, rev:   6_175 },
      { name: '止血塗佈器',      category: 'Hemostasis',           qty:  1, rev:   1_950 },
    ],
    hospitalProducts: {
      '沙爾德聖': [
        { name: '宮安康',      category: 'Adhesion Prevention',  qty: 22, rev: 242_000 },
        { name: '止血顆粒 3g', category: 'Hemostasis',           qty:  4, rev:  56_800 },
        { name: 'P-STOP-8',    category: 'Urinary Incontinence', qty:  1, rev:  38_200 },
        { name: '止血顆粒 1g', category: 'Hemostasis',           qty:  4, rev:  29_120 },
        { name: '賀邁補',      category: 'Hernia',               qty:  5, rev:   4_975 },
      ],
      '台北醫學': [
        { name: '3DMAX LIGHT', category: 'Hernia',               qty: 17, rev: 110_500 },
        { name: '宮安康',      category: 'Adhesion Prevention',  qty:  4, rev:  48_000 },
        { name: '止血顆粒 5g', category: 'Hemostasis',           qty:  1, rev:  24_600 },
        { name: 'IS-6',        category: 'Urinary Incontinence', qty:  2, rev:  19_852 },
      ],
      '恩主公': [
        { name: '宮安康',      category: 'Adhesion Prevention',  qty: 3, rev: 36_600 },
        { name: '凡萃拉',      category: 'Hernia',               qty: 1, rev: 20_130 },
        { name: '速巴定',      category: 'Hernia',               qty: 2, rev: 17_000 },
        { name: '止血顆粒 3g', category: 'Hemostasis',           qty: 1, rev: 16_000 },
        { name: 'IS-1',        category: 'Urinary Incontinence', qty: 1, rev:  9_926 },
        { name: '止血塗佈器',  category: 'Hemostasis',           qty: 1, rev:  1_950 },
      ],
      '宏恩醫療': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 6, rev: 76_800 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 5, rev: 65_000 },
        { name: '賀邁補', category: 'Hernia',              qty: 1, rev:  1_200 },
      ],
    },
  },
  {
    month: '2026-08',
    label: '8月',
    asOf: '2026-08-31',
    revenue: 881_640,
    weighted: 830_662,
    byHospital: {
      '沙爾德聖': 429_410,
      '台北醫學': 190_200,
      '恩主公':  181_430,
      '中心診所': 65_400,
      '宏恩醫療': 15_200,
    },
    byCategory: {
      'Adhesion Prevention':  505_001,
      'Hernia':               167_079,
      'Hemostasis':           165_560,
      'Urinary Incontinence': 44_000,
    },
    byProduct: [
      { name: '宮安康',      category: 'Adhesion Prevention',  qty: 40, rev: 453_201 },
      { name: '3DMAX LIGHT', category: 'Hernia',               qty: 18, rev: 117_000 },
      { name: '止血顆粒 3g', category: 'Hemostasis',           qty:  7, rev: 106_600 },
      { name: '塞納斯',      category: 'Adhesion Prevention',  qty:  4, rev:  51_800 },
      { name: 'IS-M1',       category: 'Urinary Incontinence', qty:  2, rev:  44_000 },
      { name: '止血顆粒 5g', category: 'Hemostasis',           qty:  1, rev:  24_500 },
      { name: '止血顆粒 1g', category: 'Hemostasis',           qty:  3, rev:  22_360 },
      { name: '凡萃拉',      category: 'Hernia',               qty:  1, rev:  20_130 },
      { name: '速巴定',      category: 'Hernia',               qty:  2, rev:  16_224 },
      { name: '賀邁補',      category: 'Hernia',               qty: 13, rev:  13_725 },
      { name: '止血塗佈器',  category: 'Hemostasis',           qty:  6, rev:  12_100 },
    ],
    hospitalProducts: {
      '沙爾德聖': [
        { name: '宮安康',      category: 'Adhesion Prevention',  qty: 28, rev: 308_001 },
        { name: 'IS-M1',       category: 'Urinary Incontinence', qty:  2, rev:  44_000 },
        { name: '止血顆粒 3g', category: 'Hemostasis',           qty:  3, rev:  42_600 },
        { name: '止血顆粒 1g', category: 'Hemostasis',           qty:  2, rev:  14_560 },
        { name: '賀邁補',      category: 'Hernia',               qty: 12, rev:  12_525 },
        { name: '速巴定',      category: 'Hernia',               qty:  1, rev:   7_724 },
      ],
      '台北醫學': [
        { name: '3DMAX LIGHT', category: 'Hernia',              qty: 18, rev: 117_000 },
        { name: '宮安康',      category: 'Adhesion Prevention', qty:  6, rev:  72_000 },
        { name: '賀邁補',      category: 'Hernia',              qty:  1, rev:   1_200 },
      ],
      '恩主公': [
        { name: '宮安康',      category: 'Adhesion Prevention', qty:  6, rev:  73_200 },
        { name: '止血顆粒 3g', category: 'Hemostasis',          qty:  4, rev:  64_000 },
        { name: '凡萃拉',      category: 'Hernia',              qty:  1, rev:  20_130 },
        { name: '速巴定',      category: 'Hernia',              qty:  1, rev:   8_500 },
        { name: '止血塗佈器',  category: 'Hemostasis',          qty:  4, rev:   7_800 },
        { name: '止血顆粒 1g', category: 'Hemostasis',          qty:  1, rev:   7_800 },
      ],
      '中心診所': [
        { name: '塞納斯',      category: 'Adhesion Prevention', qty:  3, rev:  39_000 },
        { name: '止血顆粒 5g', category: 'Hemostasis',          qty:  1, rev:  24_500 },
        { name: '止血塗佈器',  category: 'Hemostasis',          qty:  1, rev:   1_900 },
      ],
      '宏恩醫療': [
        { name: '塞納斯',     category: 'Adhesion Prevention', qty:  1, rev:  12_800 },
        { name: '止血塗佈器', category: 'Hemostasis',          qty:  1, rev:   2_400 },
      ],
    },
  },
  {
    month: '2026-09',
    label: '9月',
    asOf: '2026-09-30',
    revenue: 667_551,
    weighted: 630_056,
    byHospital: {
      '沙爾德聖': 381_891,
      '台北醫學': 159_000,
      '恩主公':    71_300,
      '中心診所':  52_000,
      '宏恩醫療':   3_360,
    },
    byCategory: {
      'Adhesion Prevention':  378_600,
      'Hernia':               109_030,
      'Urinary Incontinence': 102_900,
      'Hemostasis':            77_021,
    },
    byProduct: [
      { name: '宮安康',      category: 'Adhesion Prevention',  qty: 29, rev: 326_600 },
      { name: '3DMAX LIGHT', category: 'Hernia',               qty: 14, rev:  91_200 },
      { name: 'P-STOP-8',    category: 'Urinary Incontinence', qty:  2, rev:  76_400 },
      { name: '塞納斯',      category: 'Adhesion Prevention',  qty:  4, rev:  52_000 },
      { name: '止血顆粒 1g', category: 'Hemostasis',           qty:  6, rev:  44_721 },
      { name: '止血顆粒 3g', category: 'Hemostasis',           qty:  2, rev:  28_400 },
      { name: 'IS-M1',       category: 'Urinary Incontinence', qty:  1, rev:  26_500 },
      { name: '賀邁補',      category: 'Hernia',               qty: 11, rev:   9_330 },
      { name: '速巴定',      category: 'Hernia',               qty:  1, rev:   8_500 },
      { name: '止血塗佈器',  category: 'Hemostasis',           qty:  2, rev:   3_900 },
    ],
    hospitalProducts: {
      '沙爾德聖': [
        { name: '宮安康',      category: 'Adhesion Prevention',  qty: 22, rev: 242_000 },
        { name: 'P-STOP-8',    category: 'Urinary Incontinence', qty:  2, rev:  76_400 },
        { name: '止血顆粒 1g', category: 'Hemostasis',           qty:  4, rev:  29_121 },
        { name: '止血顆粒 3g', category: 'Hemostasis',           qty:  2, rev:  28_400 },
        { name: '賀邁補',      category: 'Hernia',               qty:  6, rev:   5_970 },
      ],
      '台北醫學': [
        { name: '3DMAX LIGHT', category: 'Hernia',               qty: 13, rev: 84_500 },
        { name: '宮安康',      category: 'Adhesion Prevention',  qty:  4, rev: 48_000 },
        { name: 'IS-M1',       category: 'Urinary Incontinence', qty:  1, rev: 26_500 },
      ],
      '恩主公': [
        { name: '宮安康',      category: 'Adhesion Prevention', qty: 3, rev: 36_600 },
        { name: '止血顆粒 1g', category: 'Hemostasis',          qty: 2, rev: 15_600 },
        { name: '速巴定',      category: 'Hernia',              qty: 1, rev:  8_500 },
        { name: '3DMAX LIGHT', category: 'Hernia',              qty: 1, rev:  6_700 },
        { name: '止血塗佈器',  category: 'Hemostasis',          qty: 2, rev:  3_900 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 4, rev: 52_000 },
      ],
      '宏恩醫療': [
        { name: '賀邁補', category: 'Hernia', qty: 5, rev: 3_360 },
      ],
    },
  },
  {
    month: '2026-10',
    label: '10月',
    asOf: '2026-10-31',
    revenue: 865_950,
    weighted: 819_543,
    byHospital: {
      '沙爾德聖': 456_900,
      '台北醫學': 140_500,
      '恩主公':   137_750,
      '中心診所': 105_200,
      '宏恩醫療':  25_600,
    },
    byCategory: {
      'Adhesion Prevention': 697_001,
      'Hemostasis':          117_370,
      'Hernia':               51_579,
    },
    byProduct: [
      { name: '宮安康', category: 'Adhesion Prevention', qty: 49, rev: 555_401 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 11, rev: 141_600 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 5, rev: 74_600 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 6, rev: 39_200 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 5, rev: 36_920 },
      { name: '賀邁補', category: 'Hernia', qty: 12, rev: 12_379 },
      { name: '止血塗佈器', category: 'Hemostasis', qty: 3, rev: 5_850 },
    ],
    hospitalProducts: {
      '沙爾德聖': [
        { name: '宮安康', category: 'Adhesion Prevention', qty: 34, rev: 374_001 },
        { name: '止血顆粒 3g', category: 'Hemostasis', qty: 3, rev: 42_600 },
        { name: '止血顆粒 1g', category: 'Hemostasis', qty: 4, rev: 29_120 },
        { name: '賀邁補', category: 'Hernia', qty: 11, rev: 11_179 },
      ],
      '台北醫學': [
        { name: '宮安康', category: 'Adhesion Prevention', qty: 8, rev: 96_000 },
        { name: '3DMAX LIGHT', category: 'Hernia', qty: 5, rev: 32_500 },
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 1, rev: 12_000 },
      ],
      '恩主公': [
        { name: '宮安康', category: 'Adhesion Prevention', qty: 7, rev: 85_400 },
        { name: '止血顆粒 3g', category: 'Hemostasis', qty: 2, rev: 32_000 },
        { name: '止血顆粒 1g', category: 'Hemostasis', qty: 1, rev: 7_800 },
        { name: '3DMAX LIGHT', category: 'Hernia', qty: 1, rev: 6_700 },
        { name: '止血塗佈器', category: 'Hemostasis', qty: 3, rev: 5_850 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 8, rev: 104_000 },
        { name: '賀邁補', category: 'Hernia', qty: 1, rev: 1_200 },
      ],
      '宏恩醫療': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 2, rev: 25_600 },
      ],
    },
  },
  {
    month: '2026-11',
    label: '11月',
    asOf: '2026-11-30',
    revenue: 1_247_908,
    weighted: 1_176_931,
    byHospital: {
      '西園醫院': 403_200,
      '沙爾德聖': 364_802,
      '恩主公': 220_580,
      '台北醫學': 193_126,
      '中心診所': 66_200,
    },
    byCategory: {
      'Hemostasis': 552_570,
      'Adhesion Prevention': 471_400,
      'Hernia': 214_012,
      'Urinary Incontinence': 9_926,
    },
    byProduct: [
      { name: '宮安康', category: 'Adhesion Prevention', qty: 36, rev: 406_400 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 14, rev: 371_000 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 21, rev: 138_300 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 7, rev: 106_600 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 5, rev: 65_000 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 5, rev: 36_920 },
      { name: '速巴定', category: 'Hernia', qty: 4, rev: 33_500 },
      { name: 'Ventralight ST', category: 'Hernia', qty: 1, rev: 32_730 },
      { name: '止血塗佈器', category: 'Hemostasis', qty: 14, rev: 32_200 },
      { name: 'IS-6', category: 'Urinary Incontinence', qty: 1, rev: 9_926 },
      { name: '賀邁補', category: 'Hernia', qty: 9, rev: 9_482 },
      { name: '止血塗佈器 38cm', category: 'Hemostasis', qty: 3, rev: 5_850 },
    ],
    hospitalProducts: {
      '西園醫院': [
        { name: '止血顆粒 5g', category: 'Hemostasis', qty: 14, rev: 371_000 },
        { name: '止血塗佈器', category: 'Hemostasis', qty: 14, rev: 32_200 },
      ],
      '沙爾德聖': [
        { name: '宮安康', category: 'Adhesion Prevention', qty: 26, rev: 286_000 },
        { name: '止血顆粒 3g', category: 'Hemostasis', qty: 3, rev: 42_600 },
        { name: '止血顆粒 1g', category: 'Hemostasis', qty: 4, rev: 29_120 },
        { name: '賀邁補', category: 'Hernia', qty: 7, rev: 7_082 },
      ],
      '恩主公': [
        { name: '止血顆粒 3g', category: 'Hemostasis', qty: 4, rev: 64_000 },
        { name: '3DMAX LIGHT', category: 'Hernia', qty: 9, rev: 60_300 },
        { name: 'Ventralight ST', category: 'Hernia', qty: 1, rev: 32_730 },
        { name: '速巴定', category: 'Hernia', qty: 3, rev: 25_500 },
        { name: '宮安康', category: 'Adhesion Prevention', qty: 2, rev: 24_400 },
        { name: '止血顆粒 1g', category: 'Hemostasis', qty: 1, rev: 7_800 },
        { name: '止血塗佈器 38cm', category: 'Hemostasis', qty: 3, rev: 5_850 },
      ],
      '台北醫學': [
        { name: '宮安康', category: 'Adhesion Prevention', qty: 8, rev: 96_000 },
        { name: '3DMAX LIGHT', category: 'Hernia', qty: 12, rev: 78_000 },
        { name: 'IS-6', category: 'Urinary Incontinence', qty: 1, rev: 9_926 },
        { name: '速巴定', category: 'Hernia', qty: 1, rev: 8_000 },
        { name: '賀邁補', category: 'Hernia', qty: 1, rev: 1_200 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 5, rev: 65_000 },
        { name: '賀邁補', category: 'Hernia', qty: 1, rev: 1_200 },
      ],
    },
  },
  {
    month: '2026-12',
    label: '12月',
    asOf: '2026-12-03',
    revenue: 285_762,
    weighted: 270_164,
    byHospital: {
      '西園醫院': 172_800,
      '恩主公': 39_850,
      '中心診所': 39_000,
      '沙爾德聖': 34_112,
    },
    byCategory: {
      'Hemostasis': 190_750,
      'Adhesion Prevention': 72_000,
      'Hernia': 23_012,
    },
    byProduct: [
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 6, rev: 159_000 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 3, rev: 39_000 },
      { name: '宮安康', category: 'Adhesion Prevention', qty: 3, rev: 33_000 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 1, rev: 16_000 },
      { name: '止血塗佈器', category: 'Hemostasis', qty: 6, rev: 13_800 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 2, rev: 13_400 },
      { name: '速巴定', category: 'Hernia', qty: 1, rev: 8_500 },
      { name: '止血塗佈器 38cm', category: 'Hemostasis', qty: 1, rev: 1_950 },
      { name: '賀邁補', category: 'Hernia', qty: 1, rev: 1_112 },
    ],
    hospitalProducts: {
      '西園醫院': [
        { name: '止血顆粒 5g', category: 'Hemostasis', qty: 6, rev: 159_000 },
        { name: '止血塗佈器', category: 'Hemostasis', qty: 6, rev: 13_800 },
      ],
      '恩主公': [
        { name: '止血顆粒 3g', category: 'Hemostasis', qty: 1, rev: 16_000 },
        { name: '3DMAX LIGHT', category: 'Hernia', qty: 2, rev: 13_400 },
        { name: '速巴定', category: 'Hernia', qty: 1, rev: 8_500 },
        { name: '止血塗佈器 38cm', category: 'Hemostasis', qty: 1, rev: 1_950 },
      ],
      '中心診所': [
        { name: '塞納斯', category: 'Adhesion Prevention', qty: 3, rev: 39_000, note: '11/25 出貨' },
      ],
      '沙爾德聖': [
        { name: '宮安康', category: 'Adhesion Prevention', qty: 3, rev: 33_000 },
        { name: '賀邁補', category: 'Hernia', qty: 1, rev: 1_112 },
      ],
    },
  },
  // 後續月份在此追加 ↓
];

// ── 共跑醫院（與其他業務共同負責，非全部業績都是 Mars 的）────────────────
// 這裡存「整院」全部業績；Mars 實際認領的部分由前端 perf-claims 記錄「我的支數」，
// 認領金額 = 我的支數 ÷ 整院支數 × 該產品整院金額。
export const SHARED_HOSPITALS = ['台北慈濟', '長庚土城'] as const;

export const SHARED_PERFORMANCE: Record<string, Record<string, HospProdEntry[]>> = {
  '2026-05': {
    '台北慈濟': [ // 整院 應收 490,902 / 加權 467,526
      { name: '宮安康', category: 'Adhesion Prevention', qty: 25, rev: 325000, weighted: 309524 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 1, rev: 22500, weighted: 21429 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 3, rev: 19428, weighted: 18503, note: '其中 1 片 10/28 發票' },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 6, rev: 88200, weighted: 84000 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 5, rev: 42250, weighted: 40238 },
    ],
    '長庚土城': [ // 整院 應收 935,569 / 加權 855,856
      { name: '宮安康', category: 'Adhesion Prevention', qty: 34, rev: 374000, weighted: 356190 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 2, rev: 44000, weighted: 41905 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 1, rev: 38200, weighted: 36381 },
      { name: 'IS-HELICO', category: 'Urinary Incontinence', qty: 1, rev: 9437, weighted: 8988 },
      { name: '賀邁補', category: 'Hernia', qty: 1, rev: 1112, weighted: 1059 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 26, rev: 369200, weighted: 316457 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 3, rev: 70500, weighted: 67143 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 4, rev: 29120, weighted: 27733 },
    ],
  },
  '2026-06': {
    '台北慈濟': [ // 整院 應收 547,616 / 加權 521,539
      { name: '宮安康', category: 'Adhesion Prevention', qty: 26, rev: 338000, weighted: 321905 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 2, rev: 45000, weighted: 42857 },
      { name: 'IS-6', category: 'Urinary Incontinence', qty: 1, rev: 10516, weighted: 10015 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 6, rev: 88200, weighted: 84000 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 2, rev: 49000, weighted: 46667 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 2, rev: 16900, weighted: 16095 },
    ],
    '長庚土城': [ // 整院 應收 1,037,939 / 加權 943,767
      { name: '宮安康', category: 'Adhesion Prevention', qty: 40, rev: 440000, weighted: 419048 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 2, rev: 44000, weighted: 41905 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 1, rev: 38200, weighted: 36381 },
      { name: '速巴定', category: 'Hernia', qty: 1, rev: 7724, weighted: 5885 },
      { name: '賀邁補', category: 'Hernia', qty: 1, rev: 995, weighted: 948 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 32, rev: 454400, weighted: 389486 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 4, rev: 29120, weighted: 27733 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 23500, weighted: 22381 },
    ],
  },
  '2026-07': {  // 7/1–7/31（整月）
    '台北慈濟': [ // 整院 應收 778,700 / 加權 741,619
      { name: '宮安康', category: 'Adhesion Prevention', qty: 33, rev: 429000, weighted: 408571 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 4, rev: 90000, weighted: 85714 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 11, rev: 161700, weighted: 154000 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 4, rev: 98000, weighted: 93333 },
    ],
    '長庚土城': [ // 整院 應收 1,166,244 / 加權 1,071,371
      { name: '宮安康', category: 'Adhesion Prevention', qty: 46, rev: 506000, weighted: 481905 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 2, rev: 76400, weighted: 72762 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 3, rev: 66000, weighted: 62857 },
      { name: '速巴定', category: 'Hernia', qty: 1, rev: 7724, weighted: 5885 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 28, rev: 397600, weighted: 340800 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 2, rev: 47000, weighted: 44762 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 9, rev: 65520, weighted: 62400 },
    ],
  },
  '2026-08': {  // 8/1–8/31
    '台北慈濟': [ // 整院 應收 488,298 / 加權 465,046
      { name: '宮安康', category: 'Adhesion Prevention', qty: 19, rev: 247000, weighted: 235238 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 3, rev: 73500, weighted: 70000 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 4, rev: 58800, weighted: 56000 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 2, rev: 45000, weighted: 42857 },
      { name: 'IS-6', category: 'Urinary Incontinence', qty: 3, rev: 31548, weighted: 30046 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 2, rev: 24000, weighted: 22857 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 1, rev: 8450, weighted: 8048 },
    ],
    '長庚土城': [ // 整院 應收 1,198,540 / 加權 1,090,076
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 38, rev: 539600, weighted: 462514 },
      { name: '宮安康', category: 'Adhesion Prevention', qty: 43, rev: 473000, weighted: 450476 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 3, rev: 66000, weighted: 62857 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 8, rev: 58240, weighted: 55467 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 1, rev: 38200, weighted: 36381 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 23500, weighted: 22381 },
    ],
  },
  '2026-09': {  // 9/1–9/30 整月
    '台北慈濟': [ // 整院 應收 747,866 / 加權 712,253
      { name: '宮安康', category: 'Adhesion Prevention', qty: 22, rev: 286000, weighted: 272381 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 8, rev: 180000, weighted: 171429 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 11, rev: 161700, weighted: 154000 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 3, rev: 36000, weighted: 34286 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 3, rev: 25350, weighted: 24143 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 24500, weighted: 23333 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 1, rev: 23800, weighted: 22667 },
      { name: 'IS-6', category: 'Urinary Incontinence', qty: 1, rev: 10516, weighted: 10015 },
    ],
    '長庚土城': [ // 整院 應收 943,868 / 加權 860,818
      { name: '宮安康', category: 'Adhesion Prevention', qty: 35, rev: 385000, weighted: 366667 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 26, rev: 369200, weighted: 316457 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 3, rev: 70500, weighted: 67143 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 9, rev: 65520, weighted: 62400 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 1, rev: 38200, weighted: 36381 },
      { name: '速巴定', category: 'Hernia', qty: 2, rev: 15448, weighted: 11770 },
    ],
  },
  '2026-10': {  // 10/1–10/31 完整月（1104 已定案）
    '台北慈濟': [ // 整院 應收 637,350 / 加權 607,000
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 17, rev: 249900, weighted: 238000 },
      { name: '宮安康', category: 'Adhesion Prevention', qty: 14, rev: 182000, weighted: 173333 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 5, rev: 112500, weighted: 107143 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 5, rev: 60000, weighted: 57143 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 24500, weighted: 23333 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 1, rev: 8450, weighted: 8048 },
    ],
    '長庚土城': [ // 整院 應收 974,334 / 加權 890,070
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 28, rev: 397600, weighted: 340800 },
      { name: '宮安康', category: 'Adhesion Prevention', qty: 35, rev: 385000, weighted: 366667 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 2, rev: 76400, weighted: 72762 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 7, rev: 50960, weighted: 48533 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 23500, weighted: 22381 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 1, rev: 22000, weighted: 20952 },
      { name: 'IS-HELICO', category: 'Urinary Incontinence', qty: 2, rev: 18874, weighted: 17975 },
    ],
  },
  '2026-11': {  // 11/1–11/30（未定案）
    '台北慈濟': [ // 整院 應收 674,816 / 加權 642,682
      { name: '宮安康', category: 'Adhesion Prevention', qty: 31, rev: 403000, weighted: 383810 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 8, rev: 117600, weighted: 112000 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 6, rev: 50700, weighted: 48286 },
      { name: '塞納斯', category: 'Adhesion Prevention', qty: 4, rev: 48000, weighted: 45714 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 2, rev: 45000, weighted: 42857 },
      { name: 'IS-6', category: 'Urinary Incontinence', qty: 1, rev: 10516, weighted: 10015 },
    ],
    '長庚土城': [ // 整院 應收 933,200 / 加權 854,952（賀邁補 1 片移到 SHARED_AUTO）
      { name: '宮安康', category: 'Adhesion Prevention', qty: 35, rev: 385000, weighted: 366667 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 25, rev: 355000, weighted: 304286 },
      { name: 'P-STOP-8', category: 'Urinary Incontinence', qty: 2, rev: 76400, weighted: 72762 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 10, rev: 72800, weighted: 69333 },
      { name: 'IS-M1', category: 'Urinary Incontinence', qty: 2, rev: 44000, weighted: 41905 },
    ],
  },
};

// 共跑醫院的「本人業績」：來自檔名含 Mars 的個人報表中，台北慈濟／長庚土城的紀錄。
// 這些一定是 Mars 的，直接自動計入（不需認領）。
// ⚠️ 是否與 SHARED_PERFORMANCE（整院池）重疊，要看月份 —— 見 SETTLED_SHARED_MONTHS。
export const SHARED_AUTO: Record<string, Record<string, HospProdEntry[]>> = {
  // 2026-05、06：主管 0729 更正檔已確認屬於 Mars 的共跑支數
  // 來源 `farmlands/sales/YYYYMMDD-DDMars -0729更正.xlsx`
  '2026-05': {
    '台北慈濟': [ // 本人業績 應收 61,452 / 加權 58,526
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 4, rev: 33800, weighted: 32190 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 1, rev: 14700, weighted: 14000 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 3, rev: 19428, weighted: 18503, note: '其中 1 片 10/28 發票' },
    ],
    '長庚土城': [ // 本人業績 應收 14,560 / 加權 13,867
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 2, rev: 14560, weighted: 13867 },
    ],
  },
  '2026-06': {
    '台北慈濟': [ // 本人業績 應收 77,360 / 加權 71,975
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 2, rev: 49000, weighted: 46667 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 3, rev: 19428, weighted: 18503 },
      { name: '速巴定', category: 'Hernia', qty: 1, rev: 8932, weighted: 6805 },
    ],
    '長庚土城': [ // 本人業績 應收 14,560 / 加權 13,867
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 2, rev: 14560, weighted: 13867 },
    ],
  },
  // 2026-07、08：主管 0923 更正檔已確認屬於 Mars 的共跑支數（7 月 1008 更正檔再加土城速巴定 1 支）
  // 來源 `farmlands/sales/YYYYMMDD-31Mars -0923更正.xlsx`
  // 台北慈濟 3DMAX LIGHT 2 支（發票日 7/9，由 8 月報表補登）0923 更正檔未列，
  // 但七、八月整院檔都沒有這個品項 → 不重疊、屬本人業績，故保留在 7 月。
  '2026-07': {
    '台北慈濟': [ // 本人業績 應收 115,852 / 加權 110,335
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 3, rev: 73500, weighted: 70000 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 2, rev: 29400, weighted: 28000 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 3, rev: 19428, weighted: 18503, note: '其中 1 片 10/28 發票' },
    ],
    '長庚土城': [ // 本人業績 應收 72,884 / 加權 66,590（1008 更正檔加入速巴定 7/28）
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 7, rev: 50960, weighted: 48533 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 1, rev: 14200, weighted: 12171 },
      { name: '速巴定', category: 'Hernia', qty: 1, rev: 7724, weighted: 5885 },
    ],
  },
  '2026-08': {
    '台北慈濟': [ // 本人業績 應收 106,052 / 加權 101,002
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 2, rev: 49000, weighted: 46667 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 3, rev: 44100, weighted: 42000 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 3, rev: 19428, weighted: 18503, note: '其中 1 片 10/28 發票' },
    ],
    '長庚土城': [ // 本人業績 應收 72,440 / 加權 67,638
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 8, rev: 58240, weighted: 55467 },
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 1, rev: 14200, weighted: 12171 },
    ],
  },
  // 2026-09：主管 1008 更正檔 `20260901-30Mars -1008更正.xlsx`
  '2026-09': {
    '台北慈濟': [ // 本人業績 應收 114,250 / 加權 108,810
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 4, rev: 58800, weighted: 56000 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 24500, weighted: 23333 },
      { name: '宮安康 10ML', category: 'Adhesion Prevention', qty: 1, rev: 22500, weighted: 21429 },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 1, rev: 8450, weighted: 8048 },
    ],
    '長庚土城': [ // 本人業績 應收 51,848 / 加權 46,437
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 5, rev: 36400, weighted: 34667 },
      { name: '速巴定', category: 'Hernia', qty: 2, rev: 15448, weighted: 11770 },
    ],
  },
  // 2026-10：主管 1104 更新檔 `20261001-31Mars-1104更新北慈、土長業績.xlsx`（與 Mars 手動認領完全一致）
  '2026-10': {
    // 3DMAX LIGHT ×5、速巴定 ×2 是 9 月使用、9/8・9/15 發票，但慈濟這兩項供貨合約在原廠，
    // 公司較晚收到訂單 → 公司算 Q4（10 月報表）業績，故歸 10 月，不回填 9 月。
    '台北慈濟': [ // 本人業績 應收 256,195 / 加權 240,592
      { name: '止血顆粒 3g', category: 'Hemostasis', qty: 10, rev: 147000, weighted: 140000 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 5, rev: 32380, weighted: 30838, note: '9/8、9/15 發票' },
      { name: '宮安康', category: 'Adhesion Prevention', qty: 2, rev: 26000, weighted: 24762 },
      { name: '止血顆粒 5g', category: 'Hemostasis', qty: 1, rev: 24500, weighted: 23333 },
      { name: '速巴定', category: 'Hernia', qty: 2, rev: 17865, weighted: 13611, note: '9/15 發票' },
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 1, rev: 8450, weighted: 8048 },
    ],
    '長庚土城': [ // 本人業績 應收 50,960 / 加權 48,533
      { name: '止血顆粒 1g', category: 'Hemostasis', qty: 7, rev: 50960, weighted: 48533 },
    ],
  },
  // 2026-11：個人報表 `20261101-30Mars.xlsx` 的共跑列（未定案）
  // 10/13、10/28 發票放在 11 月的檔案 → 以檔案月份為準，算 11 月（Mars 2026-11-06 確認）
  // 同產品不分列（醫師登記以產品名對應，分兩列會重複顯示）；晚到的發票寫在 note
  // 賀邁補 ×10 原本在整院檔，11/30 版改列在 Mars 個人報表 → 移到這裡，整院池不再有
  '2026-11': {
    '台北慈濟': [ // 本人業績 應收 97,911 / 加權 89,846
      { name: 'Ventralight ST', category: 'Hernia', qty: 1, rev: 25831, weighted: 24601 },
      { name: 'Ventralex ST', category: 'Hernia', qty: 2, rev: 23287, weighted: 22178, note: '10/13 發票' },
      { name: '速巴定', category: 'Hernia', qty: 2, rev: 17865, weighted: 13611 },
      { name: '3DMAX LIGHT', category: 'Hernia', qty: 3, rev: 19428, weighted: 18503, note: '其中 1 片 10/28 發票' },
      { name: '賀邁補', category: 'Hernia', qty: 10, rev: 11500, weighted: 10952 },
    ],
    '長庚土城': [ // 疝氣產品一律算 Mars（2026-11-30 Mars 指示），從整院檔移過來
      { name: '賀邁補', category: 'Hernia', qty: 1, rev: 995, weighted: 948 },
    ],
  },
};

// 共跑部分已由主管確認定案的月份。
// 這些月份 SHARED_AUTO 與 SHARED_PERFORMANCE（整院池）是「重疊」的 —— 主管直接把屬於 Mars 的
// 支數寫進個人報表，同一批貨兩邊都有。因此整院認領池一律唯讀、計算時忽略手動認領，
// 全部以 SHARED_AUTO 為準，否則會重複計算。
// 值＝確認依據（顯示在醫院卡上）。上傳新的更正檔時：數字寫進 SHARED_AUTO、這裡加一筆，整院資料不要動。
export const SETTLED_SHARED: Record<string, string> = {
  '2026-05': '0729 更正檔',
  '2026-06': '0729 更正檔',
  '2026-07': '1008 更正檔',
  '2026-08': '0923 更正檔',
  '2026-09': '1008 更正檔',
  '2026-10': '1104 更新檔',
};
export const SETTLED_SHARED_MONTHS: readonly string[] = Object.keys(SETTLED_SHARED);
export const isSettledMonth = (monthKey: string) => SETTLED_SHARED_MONTHS.includes(monthKey);
