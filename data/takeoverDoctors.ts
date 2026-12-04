// 輔大醫院 各醫師使用紀錄（依「使用日」，不是發票日）
// 來源：Mars 提供的 輔大.xlsx（2026-11-03），2026/1/7–10/28 共 195 筆（拆品項後）。
// 換算：「Arista Xg+tip」＝Xg ×1＋塗佈器 ×1；「mesh／3D mesh light」＝3DMAX LIGHT；5950xxx＝Ventralex ST、5954xxx＝Ventralight ST
// 「Ventralight （5950007）」依型號算 Ventralex ST；「游浩鈞」視為游皓鈞；「呂彥峰」依官網改為呂彥鋒。
// 2026-11 起為 Mars 接手後的使用：Mars 截院內耗材系統畫面提供（MTTZ03BAH1＝Arista 1g、MTTZ03BAH3＝Arista 3g、MTTZ03BA14／MTTZ03AA38＝塗佈器 14／38cm、MFSZ02BL53／BR53＝3DMAX LIGHT 左／右、MFSZ00BR05＝宮安康、MWDZ030059＝塞納斯 5ml），不記病患資料。
import { TAKEOVER_ROWS } from './takeoverHistory';

export type DoctorUse = { date: string; doctor: string; product: string; qty: number; raw: string };

export const FJU_DOCTOR_AS_OF = '2026-11-30';

// Mars 接手後的使用從這天算；輔大月結、發票晚一個月（11 月使用＝12 月發票）
export const FJU_MINE_FROM = '2026-11-01';

// 發票月 → 產品 → 支數，等輔大業績檔進來時填，用來跟上面的使用紀錄媒合
// 2026-12：輔大 115/12/02 採購單（Mars 2026-12-04 截圖）＝11 月使用。單價 3g 15,750、1g 7,875、塗佈器 14／38cm 各 2,250、
// 3DMAX LIGHT 6,800、宮安康 12,900；塞納斯 11,400 走沛宇生物科技下單。合計應收 281,950
export const FJU_INVOICED: Record<string, Record<string, number>> = {
  '2026-12': { 'Arista 3g': 7, 'Arista 1g': 4, 'Arista 塗佈器': 6, '3DMAX LIGHT': 2, '宮安康': 7, '塞納斯': 2 },
};

// 接手醫院：業績從哪個「發票月」開始算 Mars 的（輔大 11 月發票＝前任 10 月使用，不算）
export const TAKEOVER_START: Record<string, string> = { '西園醫院': '2026-11', '輔大醫院': '2026-12' };

/** 這個月（YYYY-MM，發票月）在該院還是前任的業績嗎 —— 只做標示與對照，不計入 Mars 業績／獎金 */
export const isPrevRep = (hosp: string, ym: string) => hosp in TAKEOVER_START && ym < TAKEOVER_START[hosp];

// 前任各月加權業績：醫院 → 發票月 → 加權
export const PREV_REP_MONTHLY: Record<string, Record<string, number>> = (() => {
  const out: Record<string, Record<string, number>> = {};
  for (const r of TAKEOVER_ROWS) {
    const m = (out[r.hosp] ??= {});
    m[r.month] = (m[r.month] ?? 0) + r.weighted;
  }
  return out;
})();

// 輔大各產品平均每單位加權業績（前任發票資料）→ 用來估算還沒開發票的使用量
export const FJU_UNIT_W: Record<string, number> = (() => {
  const s: Record<string, [number, number]> = {};
  for (const r of TAKEOVER_ROWS) if (r.hosp === '輔大醫院') {
    const e = (s[r.product] ??= [0, 0]); e[0] += r.weighted; e[1] += r.qty;
  }
  return Object.fromEntries(Object.entries(s).map(([k, [w, q]]) => [k, w / q]));
})();

/** Mars 接手後某個使用月（YYYY-MM）的輔大估算加權業績，會開在下個月的發票 */
export function fjuPendingWeighted(month: string): number {
  return FJU_DOCTOR_USES
    .filter(u => u.date >= FJU_MINE_FROM && u.date.startsWith(month))
    .reduce((s, u) => s + (FJU_UNIT_W[u.product] ?? 0) * u.qty, 0);
}

// 科別：取自輔大官網門診表（CRS＝大腸直腸外科、CVS＝心臟血管外科）；查不到的留空
export const FJU_DOCTOR_DEPT: Record<string, string> = { '胡皓淳': 'ENT', '張邦彥': 'ENT', '巫清隆': 'ENT', '林聖傑': 'GS', '黃家偉': 'GS', '劉惠珊': 'GYN', '廖守富': 'CRS', '蔡易展': 'CRS', '陳相智': 'CRS', '呂彥鋒': 'GYN', '游皓鈞': 'CVS', '張文君': 'GYN', '藍祺昀': 'GU', '余育明': 'CVS', '姚鎧泰': 'GYN' };

// 醫師備註（顯示在姓名旁）
export const FJU_DOCTOR_NOTE: Record<string, string> = { '張文君': '台大醫院婦產科，偶爾來輔大開刀' };

export const FJU_DOCTOR_USES: DoctorUse[] = [
  { date: '2026-01-07', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-01-07', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-01-07', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-01-09', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-09', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-14', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-01-14', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'pureregen' },
  { date: '2026-01-16', doctor: '廖守富', product: '3DMAX LIGHT', qty: 1, raw: 'mesh 左M' },
  { date: '2026-01-16', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-16', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-16', doctor: '游皓鈞', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-01-16', doctor: '游皓鈞', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-01-23', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-23', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-23', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-23', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-29', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-01-29', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-01-30', doctor: '廖守富', product: 'Ventralex ST', qty: 1, raw: 'Ventralight （5950007）' },
  { date: '2026-01-30', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-30', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-01-31', doctor: '林聖傑', product: '3DMAX LIGHT', qty: 1, raw: 'mesh 右M' },
  { date: '2026-02-02', doctor: '林聖傑', product: 'Ventralight ST', qty: 1, raw: '5954680.0' },
  { date: '2026-02-11', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-02-11', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-02-21', doctor: '蔡易展', product: '3DMAX LIGHT', qty: 1, raw: 'Mesh' },
  { date: '2026-02-24', doctor: '廖守富', product: '3DMAX LIGHT', qty: 1, raw: 'Mesh' },
  { date: '2026-02-25', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-02-25', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-02-26', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950007.0' },
  { date: '2026-02-26', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950008.0' },
  { date: '2026-02-27', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-02-27', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-03-04', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-03-04', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-03-13', doctor: '廖守富', product: 'Ventralight ST', qty: 1, raw: '5954790.0' },
  { date: '2026-03-15', doctor: '蔡易展', product: '3DMAX LIGHT', qty: 2, raw: '3d mesh light 左M+右M' },
  { date: '2026-03-16', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+ tip' },
  { date: '2026-03-16', doctor: '游皓鈞', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+ tip' },
  { date: '2026-03-18', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-03-18', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-03-18', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'pureregen' },
  { date: '2026-03-20', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-03-20', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+tip' },
  { date: '2026-03-31', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-04-01', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-01', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-08', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-08', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-08', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-08', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-15', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-04-15', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-15', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-15', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-15', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-04-16', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950008.0' },
  { date: '2026-04-17', doctor: '廖守富', product: 'Ventralight ST', qty: 1, raw: '5954460.0' },
  { date: '2026-04-26', doctor: '呂彥鋒', product: 'IS-M1', qty: 1, raw: 'mini sling' },
  { date: '2026-04-29', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-05-01', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950008.0' },
  { date: '2026-05-06', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'pureregen' },
  { date: '2026-05-08', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-05-08', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-05-08', doctor: '陳相智', product: '3DMAX LIGHT', qty: 1, raw: '3D mesh light' },
  { date: '2026-05-12', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-05-13', doctor: '胡皓淳', product: 'Arista 3g', qty: 2, raw: 'Arista 3g*2' },
  { date: '2026-05-14', doctor: '陳相智', product: '3DMAX LIGHT', qty: 1, raw: '3D mesh light' },
  { date: '2026-05-20', doctor: '林聖傑', product: '3DMAX LIGHT', qty: 1, raw: '3D mesh light' },
  { date: '2026-05-27', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-05-27', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'pureregen' },
  { date: '2026-06-04', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-04', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-05', doctor: '巫清隆', product: '塞納斯', qty: 2, raw: 'pureregen*2' },
  { date: '2026-06-05', doctor: '廖守富', product: 'Ventralight ST', qty: 1, raw: '5954460.0' },
  { date: '2026-06-09', doctor: '劉惠珊', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-09', doctor: '劉惠珊', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-10', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-06-10', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-10', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-11', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950009.0' },
  { date: '2026-06-17', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-17', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-18', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950008.0' },
  { date: '2026-06-24', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-24', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-24', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-24', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-24', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-24', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-26', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-26', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-26', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-06-26', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-08', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-08', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-08', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-08', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-08', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'pureregen' },
  { date: '2026-07-10', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-10', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-15', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-15', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-15', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-15', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-17', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950007.0' },
  { date: '2026-07-22', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-07-22', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-07-23', doctor: '蔡易展', product: '3DMAX LIGHT', qty: 2, raw: '3D mesh light*2' },
  { date: '2026-07-24', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-24', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-24', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-24', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-25', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-07-29', doctor: '張文君', product: 'Arista 5g', qty: 1, raw: 'Arista 5g+ tip' },
  { date: '2026-07-29', doctor: '張文君', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 5g+ tip' },
  { date: '2026-07-29', doctor: '張文君', product: '宮安康', qty: 1, raw: 'materegen' },
  { date: '2026-07-31', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-07-31', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-04', doctor: '廖守富', product: '3DMAX LIGHT', qty: 1, raw: '3D mesh light' },
  { date: '2026-08-12', doctor: '張文君', product: 'Arista 5g', qty: 1, raw: 'Arista 5g+ tip' },
  { date: '2026-08-12', doctor: '張文君', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 5g+ tip' },
  { date: '2026-08-12', doctor: '張文君', product: '宮安康', qty: 2, raw: 'materegen*2' },
  { date: '2026-08-19', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-19', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-19', doctor: '胡皓淳', product: '塞納斯', qty: 2, raw: 'pureregen*2' },
  { date: '2026-08-26', doctor: '張文君', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-26', doctor: '張文君', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-26', doctor: '張文君', product: '宮安康', qty: 2, raw: 'materegen*2' },
  { date: '2026-08-26', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-08-28', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+ tip' },
  { date: '2026-08-28', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-28', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+ tip' },
  { date: '2026-08-28', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-08-31', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-09-02', doctor: '胡皓淳', product: '塞納斯', qty: 2, raw: 'pureregen*2' },
  { date: '2026-09-02', doctor: '胡皓淳', product: '塞納斯', qty: 2, raw: 'pureregen*2' },
  { date: '2026-09-04', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-04', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-04', doctor: '黃家偉', product: 'Ventralight ST', qty: 1, raw: '5954460.0' },
  { date: '2026-09-09', doctor: '張文君', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-09', doctor: '張文君', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-09', doctor: '張文君', product: '宮安康', qty: 2, raw: 'Materegen *2' },
  { date: '2026-09-09', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-09-09', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'pureregen' },
  { date: '2026-09-10', doctor: '黃家偉', product: 'Ventralight ST', qty: 1, raw: '5954460.0' },
  { date: '2026-09-11', doctor: '呂彥鋒', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-11', doctor: '呂彥鋒', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-11', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-11', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-16', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-16', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-16', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-16', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-16', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-16', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-17', doctor: '呂彥鋒', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-17', doctor: '呂彥鋒', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-09-18', doctor: '張邦彥', product: 'Arista 1g', qty: 1, raw: 'Arista 1g+ tip' },
  { date: '2026-09-18', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 1g+ tip' },
  { date: '2026-09-22', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-09-23', doctor: '胡皓淳', product: '塞納斯', qty: 2, raw: 'pureregen*2' },
  { date: '2026-09-24', doctor: '黃家偉', product: 'Ventralex ST', qty: 1, raw: '5950009.0' },
  { date: '2026-09-30', doctor: '劉惠珊', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-09-30', doctor: '胡皓淳', product: '塞納斯', qty: 1, raw: 'Pureregen' },
  { date: '2026-10-02', doctor: '呂彥鋒', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '呂彥鋒', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-02', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-07', doctor: '胡皓淳', product: 'Arista 5g', qty: 1, raw: 'Arista 5g' },
  { date: '2026-10-08', doctor: '陳相智', product: '3DMAX LIGHT', qty: 1, raw: '3D mesh light' },
  { date: '2026-10-09', doctor: '呂彥鋒', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-10-09', doctor: '呂彥鋒', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-09', doctor: '呂彥鋒', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-09', doctor: '廖守富', product: 'Ventralight ST', qty: 1, raw: '5954680.0' },
  { date: '2026-10-09', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-09', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-14', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-10-14', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-14', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '呂彥鋒', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '呂彥鋒', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '林聖傑', product: 'Arista 3g', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-16', doctor: '林聖傑', product: 'Arista 塗佈器', qty: 1, raw: 'Arista 3g+ tip' },
  { date: '2026-10-21', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  { date: '2026-10-27', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'Arista 1g' },
  { date: '2026-10-28', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'Arista 3g' },
  // ── Mars 接手後 ──
  { date: '2026-11-04', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-04', doctor: '張文君', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-04', doctor: '張文君', product: 'Arista 塗佈器', qty: 1, raw: 'MTTZ03AA38' },
  { date: '2026-11-04', doctor: '姚鎧泰', product: '宮安康', qty: 1, raw: 'MFSZ00BR05' },
  { date: '2026-11-04', doctor: '姚鎧泰', product: '宮安康', qty: 1, raw: 'MFSZ00BR05' },
  { date: '2026-11-04', doctor: '張文君', product: '宮安康', qty: 2, raw: 'MFSZ00BR05' },
  { date: '2026-11-10', doctor: '蔡易展', product: '3DMAX LIGHT', qty: 1, raw: 'MFSZ02BR53' },
  { date: '2026-11-11', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-11', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'MTTZ03BA14' },
  { date: '2026-11-11', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'MTTZ03BAH1' },
  { date: '2026-11-13', doctor: '余育明', product: 'Arista 1g', qty: 1, raw: 'MTTZ03BAH1' },
  { date: '2026-11-13', doctor: '張邦彥', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-13', doctor: '張邦彥', product: 'Arista 塗佈器', qty: 1, raw: 'MTTZ03BA14' },
  { date: '2026-11-16', doctor: '姚鎧泰', product: '宮安康', qty: 1, raw: 'MFSZ00BR05' },
  { date: '2026-11-18', doctor: '胡皓淳', product: '塞納斯', qty: 2, raw: 'MWDZ030059' },
  { date: '2026-11-18', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-18', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'MTTZ03BA14' },
  { date: '2026-11-18', doctor: '張文君', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-18', doctor: '張文君', product: 'Arista 塗佈器', qty: 1, raw: 'MTTZ03AA38' },
  { date: '2026-11-18', doctor: '張文君', product: '宮安康', qty: 2, raw: 'MFSZ00BR05' },
  { date: '2026-11-24', doctor: '藍祺昀', product: 'Arista 1g', qty: 1, raw: 'MTTZ03BAH1' },
  { date: '2026-11-24', doctor: '蔡易展', product: '3DMAX LIGHT', qty: 1, raw: 'MFSZ02BL53' },
  { date: '2026-11-25', doctor: '胡皓淳', product: 'Arista 3g', qty: 1, raw: 'MTTZ03BAH3' },
  { date: '2026-11-25', doctor: '胡皓淳', product: 'Arista 塗佈器', qty: 1, raw: 'MTTZ03BA14' },
  { date: '2026-11-30', doctor: '游皓鈞', product: 'Arista 1g', qty: 1, raw: 'MTTZ03BAH1' },
];
