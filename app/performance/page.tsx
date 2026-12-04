'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend, BarChart, Bar,
} from 'recharts';
import {
  MY_PERFORMANCE, CAT_ZH, CAT_COLOR, HOSP_COLOR, DEPT_LABEL,
  SHARED_HOSPITALS, SHARED_PERFORMANCE, SHARED_AUTO, SETTLED_SHARED, isSettledMonth, HOSP_ORDER,
  type DoctorEntry, type HospProdEntry, type MonthPerf,
} from '@/data/myPerformance';
import { sponsorAmount } from '@/data/sponsorship';
import { SALES_BY_YEAR } from '@/data/salesHistory';
import { monthPace, monthWorkdays, isFixedMonthly, isOrderBased, hospMonthEstimate, forecastHospitals, type MonthPace } from '@/data/workdays';
import { pushToCloud, pullFromCloud } from '@/lib/supabase';
import {
  loadAllDoctors, loadDoctors, saveDoctors, migrateOldDoctorKeys,
  loadClaims, getClaim, saveClaim, isShared,
  claimedSharedMonth, effectiveMonth, effectiveAggregate, toWeighted,
  type ClaimsMap, type SharedProdView,
} from '@/lib/perfCore';
import { buildDoctorPerf, loadDoctorsForPeriod, linkDoctors, type DocPerf } from '@/lib/doctorPerf';
import { getDoctors } from '@/lib/storage';
import { TAKEOVER_START, fjuPendingWeighted, isPrevRep, PREV_REP_MONTHLY } from '@/data/takeoverDoctors';
import { TAKEOVER_PREV_REP } from '@/data/takeoverHistory';
import ProductGroupPanel from '@/components/ProductGroupPanel';
import DoctorRankBoard from '@/components/DoctorRankBoard';

const fmt = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `${Math.round(n / 1_000)}K`
  : String(n);

const fmtMoney = (n: number) => '$' + n.toLocaleString('zh-TW');

const CAT_ORDER = ['Adhesion Prevention', 'Urinary Incontinence', 'Hernia', 'Hemostasis'];
const sortByCategory = (prods: HospProdEntry[]) =>
  [...prods].sort((a, b) => {
    const diff = CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category);
    return diff !== 0 ? diff : b.rev - a.rev;
  });


const ChartTip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-lg px-4 py-3 text-sm">
      <p className="font-semibold text-gray-700 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>{p.name}：{fmtMoney(p.value)}</p>
      ))}
    </div>
  );
};

const TrendTip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const p26 = payload.find((p: any) => p.dataKey === '2026' && p.value != null);
  const pRep = payload.find((p: any) => p.dataKey === '前任' && p.value != null);
  const p25 = payload.find((p: any) => p.dataKey === '2025');
  const yoy = payload[0]?.payload?.yoy;
  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-lg px-4 py-3 text-sm min-w-[160px]">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {p26 && <p style={{ color: '#3b82f6' }}>2026：{fmtMoney(p26.value)}</p>}
      {pRep && <p className="text-gray-500">2026 前任：{fmtMoney(pRep.value)}（不計入）</p>}
      {p25 && <p className="text-gray-400">2025：{fmtMoney(p25.value)}</p>}
      {yoy !== null && yoy !== undefined && (
        <p className={`font-bold mt-1 ${yoy >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
          同期 {yoy >= 0 ? '▲' : '▼'}{Math.abs(yoy)}%
        </p>
      )}
    </div>
  );
};

const DEPT_COLOR_MAP: Record<string, string> = {
  GYN: 'bg-pink-100 text-pink-700',
  GU:  'bg-blue-100 text-blue-700',
  GS:  'bg-green-100 text-green-700',
  ENT: 'bg-orange-100 text-orange-700',
  TS:  'bg-purple-100 text-purple-700',
  BS:  'bg-rose-100 text-rose-700',
};

const ALL = '__all__';


// 同一格裡同一位醫師（科別＋姓名）合併成一筆：支數相加、備註串起來
function mergeSameDoctor(list: DoctorEntry[]): DoctorEntry[] {
  const map = new Map<string, DoctorEntry>();
  for (const d of list) {
    const k = `${d.dept}|${d.name}`;
    const m = map.get(k);
    if (!m) { map.set(k, { ...d }); continue; }
    m.qty += d.qty;
    if (d.note && !m.note?.includes(d.note)) m.note = m.note ? `${m.note}；${d.note}` : d.note;
  }
  return [...map.values()];
}

const ymLabel = (ym: string) => `${Number(ym.slice(5))}月`;
const prevYm = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };

/** 接手醫院名稱下的小字：還沒起算前說明從哪個月開始；輔大另外顯示「已使用、待下月發票」的估算 */
function TakeoverNote({ hosp, month }: { hosp: string; month: string }) {
  const start = TAKEOVER_START[hosp];
  const notes: string[] = [];
  if (month < start) notes.push(hosp === '輔大醫院' ? `${ymLabel(start)}發票起算（月結晚一個月）` : `${ymLabel(start)}起接手`);
  if (hosp === '輔大醫院') {
    // 最新業績月的使用 → 下個月發票；若最新月還在接手前，就看接手第一個使用月
    const useMonth = month < prevYm(start) ? prevYm(start) : month;
    const w = fjuPendingWeighted(useMonth);
    if (w > 0) notes.push(`${ymLabel(useMonth)}已用 約 ${Math.round(w / 1000)}K 待開發票`);
  }
  if (!notes.length) return null;
  return <div className="text-xs text-gray-500 mt-0.5 ml-4">{notes.join(' · ')}</div>;
}

export default function PerformancePage() {
  const data = MY_PERFORMANCE;
  const latest = data[data.length - 1];

  const ytdLabel = data.length === 1
    ? data[0].label
    : `${data[0].label}–${data[data.length - 1].label}`;

  const [trendHosp, setTrendHosp] = useState<string>(ALL);   // 頂部趨勢圖的醫院切換
  const [drillHosp, setDrillHosp] = useState<string | null>(null);   // 各醫院表格點選展開的細部
  const [viewMode, setViewMode] = useState<'month' | 'hospital'>('month');
  const [selectedHosp, setSelectedHosp] = useState<string>(ALL);
  const [selectedProd, setSelectedProd] = useState<string | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);   // 空=整年度；可複選多月加總
  const [claimTick, forceUpdate] = useState(0);
  const [addingTo, setAddingTo] = useState<{ prod: string } | null>(null);
  const [form, setForm] = useState<{ dept: string; name: string; qty: number | string; note: string }>({ dept: 'GYN', name: '', qty: 1, note: '' });
  // 編輯中的醫師以「科別＋姓名」辨識：畫面清單是排序＋同名合併過的，用索引會對不到存檔裡的那一筆
  const [editingDoc, setEditingDoc] = useState<{ dept: string; name: string } | null>(null);
  const [mounted, setMounted] = useState(false);  // 避免 localStorage 造成 SSR/client hydration 不一致
  const refresh = useCallback(() => forceUpdate(n => n + 1), []);

  // 載入時：先從雲端補資料（本機空才補），再把舊版分散 key 遷移合併，最後重繪
  useEffect(() => {
    setMounted(true);
    pullFromCloud().then(() => {
      migrateOldDoctorKeys();
      refresh();
    });
  }, [refresh]);

  // 認領資料（掛載後才讀 localStorage，避免 hydration 不一致）；claimTick 變動時重算
  const claims = useMemo<ClaimsMap>(() => (mounted ? loadClaims() : {}), [mounted, claimTick]);
  const ytd = useMemo(() => effectiveAggregate(data, claims), [data, claims]);
  const totalRevenue = ytd.revenueApplied;   // 累積應收（獨跑全額 + 共跑認領）

  // 月份多選：空=整年度累積；1個月=單月；2個月以上=加總（唯讀，不能認領）
  const selMonthObjs = useMemo(() => data.filter(d => selectedMonths.includes(d.label)), [data, selectedMonths]);
  const singleMonth = selectedMonths.length === 1 ? selectedMonths[0] : null;   // 只有選剛好 1 個月才可認領/編輯

  const monthData = useMemo(() => {
    if (selMonthObjs.length === 0) return ytd;
    if (selMonthObjs.length === 1) return effectiveMonth(selMonthObjs[0], claims);
    return effectiveAggregate(selMonthObjs, claims);
  }, [selMonthObjs, ytd, claims]);

  const activeMonthKey = singleMonth
    ? (data.find(d => d.label === singleMonth)?.month ?? latest.month)
    : latest.month;
  // 共跑部分已由主管確認定案 → 認領框唯讀，數字一律以 SHARED_AUTO 為準
  const settledActive = isSettledMonth(activeMonthKey);
  const settledSource = SETTLED_SHARED[activeMonthKey];

  // 季度快捷（只顯示有資料的季）
  const monthNum = (label: string) => parseInt(label, 10);
  const QUARTERS: number[][] = [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]];
  const QUARTER_NAME = ['第一季', '第二季', '第三季', '第四季'];
  const availQuarters = QUARTERS
    .map((q, i) => ({ i, months: data.filter(d => q.includes(monthNum(d.label))).map(d => d.label) }))
    .filter(q => q.months.length > 0);
  const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x));
  const activeQuarter = selectedMonths.length > 1 ? availQuarters.find(q => sameSet(q.months, selectedMonths)) : undefined;

  const periodLabel = selectedMonths.length === 0
    ? ytdLabel
    : selectedMonths.length === 1
      ? selectedMonths[0]
      : activeQuarter
        ? QUARTER_NAME[activeQuarter.i]
        : [...selectedMonths].sort((a, b) => monthNum(a) - monthNum(b)).join('＋');

  // 月份篩選列（依月份／依醫院共用）
  const clearDetail = () => { setAddingTo(null); setSelectedProd(null); };
  const toggleMonth = (label: string) => { clearDetail(); setSelectedMonths(prev => prev.includes(label) ? prev.filter(x => x !== label) : [...prev, label]); };
  const pillCls = (active: boolean) => `px-3 py-1 rounded-full text-xs font-medium transition-colors ${active ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-500 hover:border-gray-400'}`;
  const monthFilterBar = (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs text-gray-400 font-medium">月份篩選：</span>
      <button onClick={() => { clearDetail(); setSelectedMonths([]); }} className={pillCls(selectedMonths.length === 0)}>整年度</button>
      {availQuarters.map(q => (
        <button key={q.i} onClick={() => { clearDetail(); setSelectedMonths(q.months); }}
          className={pillCls(!!activeQuarter && activeQuarter.i === q.i)}>{QUARTER_NAME[q.i]}</button>
      ))}
      <span className="text-gray-200 select-none">｜</span>
      {data.map(d => d.label).map(mo => (
        <button key={mo} onClick={() => toggleMonth(mo)} className={pillCls(selectedMonths.includes(mo))}>{mo}</button>
      ))}
      {selectedMonths.length > 1 && <span className="text-xs text-amber-500 ml-1">多月加總・唯讀（認領請選單月）</span>}
    </div>
  );

  // 尚未結算完的月份（asOf 日期早於該月最後一天）→ YoY 是不完整月 vs 完整月，需標註
  const partialMonth = useMemo(() => {
    for (const m of [...data].reverse()) {
      if (!m.asOf) continue;
      const [y, mo, d] = m.asOf.split('-').map(Number);
      const lastDay = new Date(y, mo, 0).getDate();
      if (d < lastDay) return { label: m.label, asOf: `${mo}/${d}` };
    }
    return null;
  }, [data]);

  // 月份趨勢：2026 有效業績（含共跑認領）vs 2025 同期。5–6月用有效業績，其餘用 salesHistory
  const trendData = useMemo(() => {
    const rev2026 = SALES_BY_YEAR['2026'].MONTHLY_REV;
    const rev2025 = SALES_BY_YEAR['2025'].MONTHLY_REV;
    const effByLabel: Record<string, number> = {};
    for (const m of data) effByLabel[m.label] = effectiveMonth(m, claims).weighted;
    return rev2026.map(r => {
      const v26 = effByLabel[r.month] ?? r.rev;
      const v25 = rev2025.find(x => x.month === r.month)?.rev ?? 0;
      const yoy = v25 > 0 ? Math.round(((v26 - v25) / v25) * 100) : null;
      return { label: r.month, '2026': v26, '2025': v25, yoy };
    });
  }, [data, claims]);

  // ── 期間彙總（本月／本季／年度）──────────────────────────────────────
  // 年度自五月到職起算。季別以月份歸屬（Q1 1-3、Q2 4-6、Q3 7-9、Q4 10-12），
  // 只計入實際有資料的月份，所以「上季」在五月到職的情況下只有 5、6 月。
  const effByLabel = useMemo(() => {
    const o: Record<string, ReturnType<typeof effectiveMonth>> = {};
    for (const m of data) o[m.label] = effectiveMonth(m, claims);
    return o;
  }, [data, claims]);

  const quarterOf = (label: string) => Math.floor((parseInt(label, 10) - 1) / 3) + 1;
  const sumOf = (labels: string[], hosp?: string) =>
    labels.reduce((s, l) => {
      const e = effByLabel[l];
      if (!e) return s;
      return s + (hosp ? (e.byHospital[hosp] ?? 0) : e.weighted);
    }, 0);

  const periods = useMemo(() => {
    const labels = data.map(m => m.label);
    const curM = labels[labels.length - 1];
    const prevM = labels[labels.length - 2];
    const cq = quarterOf(curM);
    const curQ = labels.filter(l => quarterOf(l) === cq);
    const prevQ = labels.filter(l => quarterOf(l) === cq - 1);
    return { labels, curM, prevM, cq, curQ, prevQ };
  }, [data]);

  const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

  // 本月進度：月中看到的數字本來就落後整月，用「已過工作天」換算成預估整月（逐院算法見 hospMonthEstimate）。
  // 整月跑完的月份不預估（pace 為 null）。
  const pace: MonthPace | null = useMemo(() => {
    const m = data.find(x => x.label === periods.curM);
    return m ? monthPace(m.month, m.asOf) : null;
  }, [data, periods.curM]);

  // 單一醫院的整月估值。
  // 北醫這種「月初一次開帳」的醫院，當月只開一次、開完就不動，數字已經定案 ——
  // 不能跟著工作天放大。還沒開帳（本月為 0）就先用上月數字頂著，因為它一定會開。
  // 西園這種一次進一批的「依訂單」醫院也不放大，改用每月預期組數（見 data/workdays.ts）。
  const hospForecast = (hosp: string, v: number) => {
    if (!pace) return v;
    return Math.round(hospMonthEstimate(hosp, pace.monthKey, v, pace.elapsed, pace.total, periods.prevM ? sumOf([periods.prevM], hosp) : 0));
  };

  // 某月的整月估值：已結算的月份就是實際值；還沒跑完的當月才逐院換算
  const monthForecast = (label: string) => {
    const e = effByLabel[label];
    if (!e) return 0;
    if (!pace || label !== periods.curM) return Math.round(e.weighted);
    // 當月還沒進檔的固定開帳／依訂單醫院（如月初的北醫、輔大）也要估進去
    const prevE = periods.prevM ? effByLabel[periods.prevM] : undefined;
    return forecastHospitals(pace.monthKey, [...Object.keys(e.byHospital), ...Object.keys(prevE?.byHospital ?? {})])
      .reduce((sum, h) => sum + hospForecast(h, e.byHospital[h] ?? 0), 0);
  };
  const forecastOf = (labels: string[]) => labels.reduce((s, l) => s + monthForecast(l), 0);

  // 某院的本季預估：季內已結算的月份用實際值，只有還沒跑完的當月換算
  const quarterForecast = (hosp: string) =>
    periods.curQ.reduce((s, l) => s + (pace && l === periods.curM
      ? hospForecast(hosp, sumOf([l], hosp))
      : Math.round(sumOf([l], hosp))), 0);

  // 推到 12 月：拿最近三個「完整月份」（不含還沒跑完的當月）當基礎。
  // 用日均而不是月均 —— 各月工作天數不一樣（10月 20 天、12月 22 天），
  // 直接套月均會把工作天多的月份低估。
  const yearEnd = useMemo(() => {
    const monthKeyOf = (label: string) => data.find(d => d.label === label)?.month;
    const complete = periods.labels.filter(l => l !== periods.curM || !pace);
    const base = complete.slice(-3);
    const curNum = parseInt(periods.curM, 10);
    if (!base.length || curNum >= 12) return null;

    let rev = 0, days = 0;
    for (const l of base) {
      const mk = monthKeyOf(l);
      if (!mk) continue;
      rev += sumOf([l]);
      days += monthWorkdays(mk);
    }
    if (days <= 0) return null;
    const perDay = rev / days;

    const year = (monthKeyOf(periods.curM) ?? latest.month).split('-')[0];
    const rest: { label: string; workdays: number; value: number }[] = [];
    for (let mo = curNum + 1; mo <= 12; mo++) {
      const wd = monthWorkdays(`${year}-${String(mo).padStart(2, '0')}`);
      rest.push({ label: `${mo}月`, workdays: wd, value: Math.round(perDay * wd) });
    }
    const restTotal = rest.reduce((s, r) => s + r.value, 0);
    return {
      base, perDay: Math.round(perDay), baseDays: days, rest, restTotal,
      total: forecastOf(periods.labels) + restTotal,
    };
    // sumOf / forecastOf 由 effByLabel 推導，不另列依賴
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, periods, pace, effByLabel]);

  // 各醫院：本月／上月、本季／上季
  const hospPeriodRows = useMemo(() => {
    // 輔大・西園（接手醫院）就算還沒有業績也列出來，10 月以前是前任的、不算
    const hs = HOSP_ORDER.filter(h => h in TAKEOVER_START || periods.labels.some(l => (effByLabel[l]?.byHospital[h] ?? 0) > 0));
    // 接手前的月份沒有 Mars 的業績 → 比較基準改用前任的數字（只當對照，標「vs 前任」）
    const ymOf = (l: string) => data.find(d => d.label === l)?.month ?? '';
    const prevRepOf = (ls: string[], h: string) => ls.reduce((s, l) => s + (isPrevRep(h, ymOf(l)) ? Math.round(PREV_REP_MONTHLY[h]?.[ymOf(l)] ?? 0) : 0), 0);
    return hs.map(h => {
      const m = sumOf([periods.curM], h);
      // 本月也還在前任期間（輔大 11 月發票）→ 沒有可比的，不比
      const mPrevRep = periods.prevM && !isPrevRep(h, ymOf(periods.curM)) ? prevRepOf([periods.prevM], h) : 0;
      const mPrev = mPrevRep || (periods.prevM ? sumOf([periods.prevM], h) : 0);
      const q = sumOf(periods.curQ, h);
      // 本季還有前任的月份（接手那一季）→ Mars 只有部分月份，跟上季整季比沒意義，不比
      const qMixed = periods.curQ.some(l => isPrevRep(h, ymOf(l)));
      const qPrevRep = qMixed ? 0 : prevRepOf(periods.prevQ, h);
      const qPrev = qMixed ? 0 : sumOf(periods.prevQ, h) + qPrevRep;
      const prevYtd = Object.entries(PREV_REP_MONTHLY[h] ?? {}).filter(([ym]) => ym.startsWith('2026') && isPrevRep(h, ym)).reduce((s, [, v]) => s + v, 0);
      return {
        hosp: h, m, mPrev, mPct: pct(m, mPrev), q, qPrev, qPct: pct(q, qPrev), ytd: sumOf(periods.labels, h),
        vsPrevRep: mPrevRep > 0, qVsPrevRep: qPrevRep > 0, qMixed, prevYtd: Math.round(prevYtd),
      };
    }).sort((a, b) => b.m - a.m || b.q - a.q);
  }, [periods, effByLabel]);

  // 點選醫院後的細部：逐月業績、逐月品類、產品明細
  const drill = useMemo(() => {
    if (!drillHosp) return null;
    const monthly = periods.labels.map(l => ({
      label: l,
      業績: Math.round(effByLabel[l]?.byHospital[drillHosp] ?? 0),
    }));
    const cats = new Set<string>();
    const catMonthly = periods.labels.map(l => {
      const row: Record<string, number | string> = { label: l };
      for (const p of (effByLabel[l]?.hospitalProducts[drillHosp] ?? [])) {
        cats.add(p.category);
        row[p.category] = ((row[p.category] as number) ?? 0) + p.rev;
      }
      return row;
    });
    const prodMap: Record<string, { cat: string; byMonth: Record<string, number>; qty: number; total: number }> = {};
    for (const l of periods.labels) {
      for (const p of (effByLabel[l]?.hospitalProducts[drillHosp] ?? [])) {
        if (!prodMap[p.name]) prodMap[p.name] = { cat: p.category, byMonth: {}, qty: 0, total: 0 };
        prodMap[p.name].byMonth[l] = (prodMap[p.name].byMonth[l] ?? 0) + p.rev;
        prodMap[p.name].qty += p.qty;
        prodMap[p.name].total += p.rev;
      }
    }
    const products = Object.entries(prodMap)
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.total - a.total);
    return { monthly, catMonthly, cats: [...cats], products };
  }, [drillHosp, periods, effByLabel]);

  // 各醫院逐月（2026 有效業績 vs 2025 同期）——供頂部醫院切換與小倍數圖使用。
  // 有個人明細的月份用有效業績（含共跑認領）；其餘月份回退 salesHistory。
  const hospMonthly = useMemo(() => {
    const eff: Record<string, Record<string, number>> = {};
    for (const m of data) eff[m.label] = effectiveMonth(m, claims).byHospital;
    const h26 = SALES_BY_YEAR['2026'].MONTHLY_BY_HOSPITAL;
    const h25 = SALES_BY_YEAR['2025'].MONTHLY_BY_HOSPITAL;
    const out: Record<string, TrendRow[]> = {};
    for (const h of HOSP_ORDER) {
      out[h] = SALES_BY_YEAR['2026'].MONTHLY_REV.map(r => {
        const mm = String(parseInt(r.month, 10)).padStart(2, '0');
        const prev = isPrevRep(h, `2026-${mm}`);   // 接手前：前任的業績，只供對照
        const rep = PREV_REP_MONTHLY[h];
        const v26 = prev
          ? Math.round(rep?.[`2026-${mm}`] ?? 0)
          : eff[r.month]
            ? Math.round(eff[r.month][h] ?? 0)
            : Number(h26.find(x => x.month === r.month)?.[h] ?? 0);
        // 接手醫院 2025 沒有 Mars 的資料，同期用前任的數字
        const v25 = Number(h25.find(x => x.month === r.month)?.[h] ?? 0) || Math.round(rep?.[`2025-${mm}`] ?? 0);
        return { label: r.month, '2026': v26, '2025': v25, yoy: v25 > 0 ? Math.round(((v26 - v25) / v25) * 100) : null, ...(prev && { prev: true }) };
      });
    }
    return out;
  }, [data, claims]);

  // 頂部趨勢圖顯示的序列：全部或單一醫院
  const activeTrend: TrendRow[] = trendHosp === ALL ? trendData : (hospMonthly[trendHosp] ?? []);
  const trendColor = trendHosp === ALL ? '#3b82f6' : (HOSP_COLOR[trendHosp] ?? '#3b82f6');

  // 年度累積醫院排名：未納入個人明細的月份用 salesHistory，5–6月用有效業績（含共跑認領）
  const ytdHospData = useMemo(() => {
    const map: Record<string, number> = {};
    const effLabels = new Set(data.map(m => m.label));
    for (const row of SALES_BY_YEAR['2026'].MONTHLY_BY_HOSPITAL) {
      if (effLabels.has(row.month as string)) continue;
      for (const [k, v] of Object.entries(row)) {
        if (k !== 'month' && typeof v === 'number' && v > 0) map[k] = (map[k] ?? 0) + v;
      }
    }
    for (const m of data) {
      for (const [h, v] of Object.entries(effectiveMonth(m, claims).byHospital)) {
        if (v > 0) map[h] = (map[h] ?? 0) + v;
      }
    }
    return Object.entries(map)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([name, rev]) => ({ name, 年度累積: rev }));
  }, [data, claims]);

  // 最新月份醫院排名（有效業績，含共跑認領；未認領的共跑醫院不列入排名）
  const latestHospData = useMemo(() => {
    const e = effectiveMonth(latest, claims);
    return Object.entries(e.byHospital)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([name, rev]) => ({ name, [latest.label]: rev }));
  }, [latest, claims]);

  // 依醫院模式：選定醫院的每月有效業績走勢
  const hospTrend = useMemo(() => {
    return data.map(m => {
      const e = effectiveMonth(m, claims);
      const rev = selectedHosp === ALL ? e.weighted : (e.byHospital[selectedHosp] ?? 0);
      return { label: m.label, 業績: Math.round(rev) };
    });
  }, [data, selectedHosp, claims]);

  // 切換檢視模式：進「依醫院」時，詳情需要具體月份＋具體醫院，補上預設值
  const switchMode = (mode: 'month' | 'hospital') => {
    setViewMode(mode);
    setAddingTo(null);
    setSelectedProd(null);
    if (mode === 'hospital') {
      if (selectedMonths.length === 0) setSelectedMonths([latest.label]);
      if (selectedHosp === ALL && latestHospData[0]) setSelectedHosp(latestHospData[0].name);
    }
  };

  const hospList = Object.keys(monthData.byHospital);
  const isAll = selectedHosp === ALL;
  const isSharedHosp = !isAll && isShared(selectedHosp);

  // 共跑醫院：依整院金額排序（未認領的大產品也留在上方方便認領）；否則依認領/加權金額
  const rawHospProds: HospProdEntry[] = isAll
    ? monthData.byProduct
    : (monthData.hospitalProducts[selectedHosp] ?? []);
  const hospProds: HospProdEntry[] = isSharedHosp
    ? [...rawHospProds].sort((a, b) => {
        const diff = CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category);
        return diff !== 0 ? diff : ((b as SharedProdView).gross ?? b.rev) - ((a as SharedProdView).gross ?? a.rev);
      })
    : sortByCategory(rawHospProds);
  const hospTotal = isAll ? monthData.revenue : (monthData.byHospital[selectedHosp] ?? 0);
  // 共跑醫院拆解（加權）：本人業績(Mars檔) / 認領 / 整院認領池
  const sharedRows = isSharedHosp ? (hospProds as SharedProdView[]) : [];
  const autoTotal  = sharedRows.filter(p => p.auto || p.confirmed).reduce((s, p) => s + p.rev, 0);
  const claimTotal = sharedRows.filter(p => !p.auto && !p.confirmed).reduce((s, p) => s + p.rev, 0);
  const poolGrossTotal = sharedRows.filter(p => !p.auto).reduce((s, p) => s + (p.gross ?? 0), 0);

  const catAgg: Record<string, number> = {};
  if (isAll) {
    Object.entries(monthData.byCategory).forEach(([cat, rev]) => { catAgg[cat] = rev; });
  } else {
    hospProds.forEach(p => { catAgg[p.category] = (catAgg[p.category] ?? 0) + p.rev; });
  }
  const catPieData = Object.entries(catAgg)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, value]) => ({ name: CAT_ZH[cat] ?? cat, cat, value }));

  // 整年度時跨月合計；單月時只讀該月
  const months4Doctors = selectedMonths.length ? selMonthObjs.map(m => m.month) : data.map(m => m.month);

  // 讀取單一醫院＋產品的醫師資料（可跨月合計）；計算本體在 lib/doctorPerf
  const docsForPeriod = (hosp: string, prod: string): DoctorEntry[] => {
    if (!mounted) return [];  // 掛載前回傳空，與 SSR 一致避免 hydration mismatch
    return loadDoctorsForPeriod(months4Doctors, hosp, prod).sort((a, b) => b.qty - a.qty);
  };

  // ⚠ 必須放在 docsForPeriod 之後（先前放在前面會 TDZ crash）
  // 每個產品「登記醫師支數」是否超過可分配數量（共跑醫院＝認領支數，其餘＝發票件數）
  const overAllocated = (isAll ? [] : hospProds).map(prod => {
    const used = docsForPeriod(selectedHosp, prod.name).reduce((s, d) => s + d.qty, 0);
    const sv = prod as SharedProdView;
    return { name: prod.name, used, qty: prod.qty, pool: isSharedHosp && sv.auto === false, confirmed: !!sv.confirmed };
  }).filter(o => o.used > o.qty);

  const rankingDoctors: (DoctorEntry & { hosps?: string[] })[] = (() => {
    if (!selectedProd) return [];
    const targetHosps = isAll ? hospList : [selectedHosp];
    const map: Record<string, DoctorEntry & { hosps: string[] }> = {};
    for (const hosp of targetHosps) {
      for (const mk of months4Doctors) {
        loadDoctors(mk, hosp, selectedProd).forEach(d => {
          const key = `${d.dept}|${d.name}`;
          if (!map[key]) map[key] = { ...d, qty: 0, hosps: [] };
          map[key].qty += d.qty;
          if (!map[key].hosps.includes(hosp)) map[key].hosps.push(hosp);
        });
      }
    }
    return Object.values(map).sort((a, b) => b.qty - a.qty);
  })();

  // 醫師業績排行榜：反推每位醫師的業績貢獻（產品業績 × 該醫師佔該產品數量比例）
  // 另計學術贊助、活躍月數、逐月走勢，供指標列使用。
  // 醫師業績歸屬：改由 lib/doctorPerf 計算，與客戶資料庫共用同一份邏輯
  const doctorLeaderboard: DocPerf[] = useMemo(() => {
    if (!mounted) return [];   // 掛載前回傳空，與 SSR 一致避免 hydration mismatch
    return buildDoctorPerf(
      selectedMonths.length ? selMonthObjs : data,
      claims,
      isAll ? hospList : [selectedHosp],
      monthData,
    );
    // hospList 由 monthData 推導，不另列依賴
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, data, selMonthObjs, selectedMonths, claims, isAll, selectedHosp, monthData]);
  const docTotalRev = doctorLeaderboard.reduce((s, d) => s + d.rev, 0) || 1;

  // 對接客戶資料庫：用姓名把醫師接回 CRM，接不到的（多半打錯字）直接在畫面提示
  const docLink = useMemo(
    () => (mounted ? linkDoctors(doctorLeaderboard, getDoctors()) : { byName: {}, unmatched: [] }),
    [mounted, doctorLeaderboard],
  );

  const periodMonths = (selectedMonths.length ? selMonthObjs : data).length || 1;
  // 醫師登記涵蓋率：已歸屬到醫師的業績 ÷ 期間該範圍總業績。
  // 未登記的月份會讓「活躍月數／月均」偏低，這裡明示以免誤讀。
  const docCoverage = (() => {
    const targetHosps = isAll ? hospList : [selectedHosp];
    const scope = targetHosps.reduce((s, h) =>
      s + (monthData.hospitalProducts[h] ?? []).reduce((t, p) => t + p.rev, 0), 0);
    return scope > 0 ? Math.round((docTotalRev / scope) * 100) : 100;
  })();

  // 醫師名冊：所有輸入過的醫師去重（{科別,姓名}），新增時自動比對，避免選字錯誤造成重複醫師
  const doctorRoster = useMemo(() => {
    if (!mounted) return [] as { dept: string; name: string; count: number }[];
    const map: Record<string, { dept: string; name: string; count: number }> = {};
    for (const arr of Object.values(loadAllDoctors())) {
      for (const d of arr) {
        const k = `${d.dept}|${d.name}`;
        if (!map[k]) map[k] = { dept: d.dept, name: d.name, count: 0 };
        map[k].count += d.qty;
      }
    }
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [mounted, claimTick]);

  // 認領：寫入某月某共跑醫院某產品「我的支數」
  const handleClaim = (hosp: string, prod: string, grossQty: number, val: string | number) => {
    const q = Math.max(0, Math.min(Math.floor(Number(val) || 0), grossQty));
    saveClaim(activeMonthKey, hosp, prod, q);
    refresh();
  };

  const handleAdd = (prod: string) => {
    const qty = Number(form.qty);
    if (!form.name.trim() || qty < 1) return;
    const entry: DoctorEntry = { dept: form.dept, name: form.name.trim(), qty, ...(form.note.trim() ? { note: form.note.trim() } : {}) };
    let existing = loadDoctors(activeMonthKey, selectedHosp, prod);
    // 編輯＝把這位醫師（可能存成好幾筆）整個換成新的一筆
    if (editingDoc) existing = existing.filter(d => !(d.dept === editingDoc.dept && d.name === editingDoc.name));
    existing.push(entry);
    saveDoctors(activeMonthKey, selectedHosp, prod, mergeSameDoctor(existing));
    setAddingTo(null);
    setEditingDoc(null);
    setForm({ dept: 'GYN', name: '', qty: 1, note: '' });
    refresh();
  };

  const handleDelete = (prod: string, doc: { dept: string; name: string }) => {
    const existing = loadDoctors(activeMonthKey, selectedHosp, prod)
      .filter(d => !(d.dept === doc.dept && d.name === doc.name));
    saveDoctors(activeMonthKey, selectedHosp, prod, existing);
    refresh();
  };

  const openEdit = (prod: string, entry: DoctorEntry) => {
    setAddingTo({ prod });
    setEditingDoc({ dept: entry.dept, name: entry.name });
    setForm({ dept: entry.dept, name: entry.name, qty: entry.qty, note: entry.note ?? '' });
  };

  // 醫院選擇 pills（依月份／依醫院兩種模式共用）
  const hospPills = (
    <div className="flex gap-3 flex-wrap">
      <button
        onClick={() => { setSelectedHosp(ALL); setAddingTo(null); setSelectedProd(null); }}
        className={`flex items-center gap-3 px-5 py-3 rounded-2xl border-2 text-sm font-medium transition-all ${
          isAll ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
        }`}
      >
        <div className="w-2 h-2 rounded-full bg-gray-400" />
        <span>全部</span>
        <span className={`text-xs ${isAll ? 'text-blue-500' : 'text-gray-400'}`}>
          {fmtMoney(monthData.revenue)} · 100%
        </span>
      </button>
      {hospList.map(hosp => {
        const rev = monthData.byHospital[hosp];
        const pct = Math.round((rev / monthData.revenue) * 100);
        const isActive = hosp === selectedHosp;
        return (
          <button key={hosp}
            onClick={() => { setSelectedHosp(hosp); setAddingTo(null); setSelectedProd(null); }}
            className={`flex items-center gap-3 px-5 py-3 rounded-2xl border-2 text-sm font-medium transition-all ${
              isActive ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            <div className="w-2 h-2 rounded-full" style={{ background: HOSP_COLOR[hosp] ?? '#94a3b8' }} />
            <span>{hosp}</span>
            <span className={`text-xs ${isActive ? 'text-blue-500' : 'text-gray-400'}`}>
              {fmtMoney(rev)} · {pct}%
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">個人業績</h1>
            <p className="text-sm text-gray-500">
              何季倫 · 2026 年
              {(() => {
                const a = [...data].reverse().find((m) => m.asOf);
                if (!a?.asOf) return null;
                const [, mm, dd] = a.asOf.split('-');
                return (
                  <span className="ml-2 text-gray-400">
                    · 資料更新至 {Number(mm)}/{Number(dd)}
                  </span>
                );
              })()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-sm text-gray-600 hover:text-blue-600">主頁</Link>
            <Link href="/customers" className="text-sm text-gray-600 hover:text-blue-600">客戶</Link>
            <Link href="/products" className="text-sm text-gray-600 hover:text-blue-600">產品</Link>
            <Link href="/takeover" className="text-sm text-gray-600 hover:text-blue-600">輔大・西園</Link>
            <Link href="/sponsorship" className="text-sm text-gray-600 hover:text-blue-600">學術贊助</Link>
            <Link href="/bonus" className="text-sm text-gray-600 hover:text-blue-600">獎金</Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">

        {/* 本月／本季／年度 */}
        <div className="grid grid-cols-3 gap-4 items-stretch">
          <PeriodCard label={`本月・${periods.curM}`} value={sumOf([periods.curM])}
            cmpLabel={periods.prevM ? `上月 ${periods.prevM}` : undefined}
            cmpValue={periods.prevM ? sumOf([periods.prevM]) : undefined}
            note={partialMonth?.label === periods.curM ? `僅計至 ${partialMonth.asOf}` : undefined}
            forecast={pace ? [{
              label: '預估整月', value: monthForecast(periods.curM),
              note: `已過 ${pace.elapsed}／全月 ${pace.total} 工作天`,
            }] : undefined} />
          <PeriodCard label={`本季・第${['一','二','三','四'][periods.cq - 1]}季`} value={sumOf(periods.curQ)}
            cmpLabel={periods.prevQ.length ? `上季（${periods.prevQ.join('＋')}）` : undefined}
            cmpValue={periods.prevQ.length ? sumOf(periods.prevQ) : undefined}
            note={`本季含 ${periods.curQ.join('＋')}`}
            forecast={pace ? [{
              label: '預估本季', value: forecastOf(periods.curQ),
              note: `${periods.curM}補成整月`,
            }] : undefined} />
          <PeriodCard label="年度累計" value={sumOf(periods.labels)} accent
            note={`${ytdLabel}（五月到職起算）· 月均 ${fmtMoney(Math.round(sumOf(periods.labels) / periods.labels.length))}`}
            forecast={[
              ...(pace ? [{
                label: `預估到${periods.curM}底`, value: forecastOf(periods.labels),
                note: `${periods.curM}補成整月`,
              }] : []),
              ...(yearEnd ? [{
                label: '預估全年', value: yearEnd.total, strong: true,
                note: `${yearEnd.rest[0].label}–12月用近三完整月日均 ${fmtMoney(yearEnd.perDay)}/工作天`,
              }] : []),
            ]} />
        </div>

        {/* 各醫院：本月／本季，各自對比上一期 */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-baseline gap-3 mb-4">
            <h2 className="text-base font-semibold text-gray-800">各醫院表現</h2>
            <span className="text-xs text-gray-400">本月比上月、本季比上季；點醫院看細部</span>
            {partialMonth?.label === periods.curM && (
              <span className="text-xs text-amber-600 ml-auto">
                ※ {periods.curM}僅計至 {partialMonth.asOf}
                {pace && `，預估整月＝已進＋剩餘 ${pace.total - pace.elapsed} 工作天 × 日均（本月與上月依已過 ${pace.elapsed}／${pace.total} 天加權；北醫・輔大固定開帳、西園依訂單）`}
              </span>
            )}
          </div>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-xs text-gray-400 border-b border-gray-100">
                <th className="text-left font-medium py-2 pr-3">醫院</th>
                <th className="text-right font-medium py-2 px-3">本月 {periods.curM}</th>
                {pace && (
                  <th className="text-right font-medium py-2 px-3 text-blue-500"
                    title={`已進業績＋剩餘 ${pace.total - pace.elapsed} 個工作天 × 日均（本月與上月日均依已過天數加權）`}>
                    預估整月
                  </th>
                )}
                <th className="text-right font-medium py-2 px-3 w-28">{pace ? '預估 vs 上月' : 'vs 上月'}</th>
                <th className="text-right font-medium py-2 px-3">本季</th>
                {pace && (
                  <th className="text-right font-medium py-2 px-3 text-blue-500"
                    title={`季內已結算的月份用實際值，只有 ${periods.curM} 用工作天換算`}>
                    預估本季
                  </th>
                )}
                <th className="text-right font-medium py-2 px-3 w-28">{pace ? '預估 vs 上季' : 'vs 上季'}</th>
                <th className="text-right font-medium py-2 pl-3">年度累計</th>
                <th className="w-6" />
              </tr>
            </thead>
            <tbody>
              {hospPeriodRows.map(r => {
                const on = drillHosp === r.hosp;
                return (
                  <tr key={r.hosp}
                    onClick={() => { const n = on ? null : r.hosp; setDrillHosp(n); setTrendHosp(n ?? ALL); }}
                    className={`border-b border-gray-50 cursor-pointer transition-colors ${on ? 'bg-gray-50' : 'hover:bg-gray-50/60'}`}>
                    <td className="py-2.5 pr-3">
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: HOSP_COLOR[r.hosp] }} />
                        <span className="font-medium text-gray-800">{r.hosp}</span>
                      </span>
                      {r.hosp in TAKEOVER_START && <TakeoverNote hosp={r.hosp} month={latest.month} />}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-gray-900">{r.m.toLocaleString('zh-TW')}</td>
                    {pace && (
                      <td className="py-2.5 px-3 text-right font-semibold text-blue-600"
                        title={isFixedMonthly(r.hosp)
                          ? (r.m > 0 ? '月初一次開帳，當月數字已定案，不做工作天換算' : '月初一次開帳，還沒開：輔大用上月使用紀錄估、其他用上月數字')
                          : isOrderBased(r.hosp) ? '一次進一批，不做工作天換算：取已進業績與每月預期組數較大者' : undefined}>
                        {hospForecast(r.hosp, r.m).toLocaleString('zh-TW')}
                        {isFixedMonthly(r.hosp) && <span className="text-[10px] text-gray-400 ml-1">{r.m > 0 ? '已定案' : '待開帳'}</span>}
                        {isOrderBased(r.hosp) && <span className="text-[10px] text-gray-400 ml-1">依訂單</span>}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right">
                      <DeltaBadge v={pace ? pct(hospForecast(r.hosp, r.m), r.mPrev) : r.mPct} base={r.mPrev} />
                      {r.vsPrevRep && <div className="text-[10px] text-gray-400 mt-0.5">vs 前任 {r.mPrev.toLocaleString('zh-TW')}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-gray-900">{r.q.toLocaleString('zh-TW')}</td>
                    {pace && (
                      <td className="py-2.5 px-3 text-right font-semibold text-blue-600">
                        {quarterForecast(r.hosp).toLocaleString('zh-TW')}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-right">
                      <DeltaBadge v={pace ? pct(quarterForecast(r.hosp), r.qPrev) : r.qPct} base={r.qPrev} />
                      {r.qMixed && <div className="text-[10px] text-gray-400 mt-0.5">接手季，不比</div>}
                      {r.qVsPrevRep && <div className="text-[10px] text-gray-400 mt-0.5">vs 前任 {r.qPrev.toLocaleString('zh-TW')}</div>}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-gray-500">
                      {r.ytd.toLocaleString('zh-TW')}
                      {r.prevYtd > 0 && <div className="text-[10px] text-gray-400 mt-0.5" title={`前任（${TAKEOVER_PREV_REP}）的業績，只供對照，不計入業績與獎金`}>前任 {r.prevYtd.toLocaleString('zh-TW')} 不計</div>}
                    </td>
                    <td className="text-gray-300 text-xs text-center">{on ? '▾' : '▸'}</td>
                  </tr>
                );
              })}
              <tr className="bg-gray-50/80 font-bold">
                <td className="py-2.5 pr-3 text-gray-700">合計</td>
                <td className="py-2.5 px-3 text-right text-gray-900">{sumOf([periods.curM]).toLocaleString('zh-TW')}</td>
                {pace && (
                  <td className="py-2.5 px-3 text-right text-blue-600">
                    {monthForecast(periods.curM).toLocaleString('zh-TW')}
                  </td>
                )}
                <td className="py-2.5 px-3 text-right"><DeltaBadge v={pct(pace ? monthForecast(periods.curM) : sumOf([periods.curM]), periods.prevM ? sumOf([periods.prevM]) : 0)} /></td>
                <td className="py-2.5 px-3 text-right text-gray-900">{sumOf(periods.curQ).toLocaleString('zh-TW')}</td>
                {pace && (
                  <td className="py-2.5 px-3 text-right text-blue-600">
                    {forecastOf(periods.curQ).toLocaleString('zh-TW')}
                  </td>
                )}
                <td className="py-2.5 px-3 text-right">
                  <DeltaBadge v={pct(pace ? forecastOf(periods.curQ) : sumOf(periods.curQ), sumOf(periods.prevQ))} />
                </td>
                <td className="py-2.5 pl-3 text-right text-gray-700">{sumOf(periods.labels).toLocaleString('zh-TW')}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>

        {/* 點選醫院後的細部 */}
        {drillHosp && drill && (
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <div className="flex items-baseline gap-3 mb-4">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: HOSP_COLOR[drillHosp] }} />
              <h2 className="text-base font-semibold text-gray-800">{drillHosp}</h2>
              <span className="text-xs text-gray-400">逐月業績與產品線變化</span>
              <button onClick={() => { setDrillHosp(null); setTrendHosp(ALL); }}
                className="ml-auto text-xs text-gray-400 hover:text-gray-600">收起</button>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-xs text-gray-400 font-medium mb-2">逐月業績（加權）</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={drill.monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip content={<TrendTip />} cursor={{ fill: '#f9fafb' }} />
                    <Bar dataKey="業績" fill={HOSP_COLOR[drillHosp]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium mb-2">產品線組成（加權）</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={drill.catMonthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip content={<CatTip />} cursor={{ fill: '#f9fafb' }} />
                    <Legend formatter={(v) => CAT_ZH[v] ?? v} wrapperStyle={{ fontSize: 11, color: '#6b7280', paddingTop: 6 }} />
                    {drill.cats.map((c, i) => (
                      <Bar key={c} dataKey={c} stackId="a" fill={CAT_COLOR[c] ?? '#94a3b8'}
                        isAnimationActive={false} stroke="#fff" strokeWidth={2}
                        radius={i === drill.cats.length - 1 ? [4, 4, 0, 0] : undefined} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 產品明細：逐月 */}
            <div className="mt-5 pt-4 border-t border-gray-100 overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="text-left font-medium py-2 pr-3">產品</th>
                    {periods.labels.map(l => <th key={l} className="text-right font-medium py-2 px-3">{l}</th>)}
                    <th className="text-right font-medium py-2 pl-3">合計</th>
                    <th className="text-right font-medium py-2 pl-3 w-14">件數</th>
                  </tr>
                </thead>
                <tbody>
                  {drill.products.map(p => (
                    <tr key={p.name} className="border-b border-gray-50">
                      <td className="py-2 pr-3">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: CAT_COLOR[p.cat] ?? '#94a3b8' }} />
                          <span className="text-gray-700">{p.name}</span>
                        </span>
                      </td>
                      {periods.labels.map(l => (
                        <td key={l} className={`py-2 px-3 text-right ${p.byMonth[l] ? 'text-gray-700' : 'text-gray-300'}`}>
                          {p.byMonth[l] ? fmt(p.byMonth[l]) : '—'}
                        </td>
                      ))}
                      <td className="py-2 pl-3 text-right font-semibold text-gray-900">{p.total.toLocaleString('zh-TW')}</td>
                      <td className="py-2 pl-3 text-right text-gray-400 text-xs">{p.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 各產品群表現：產品群 × 醫院疊加 */}
        <ProductGroupPanel effByLabel={effByLabel} periods={periods}
          partialNote={partialMonth?.label === periods.curM ? partialMonth.asOf : undefined} />

        {/* 月份趨勢折線圖 */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-baseline gap-3 mb-3">
            <h2 className="text-base font-semibold text-gray-800">月份業績趨勢（加權業績）</h2>
            <span className="text-xs text-gray-400">— 2026 實線　- - 2025 同期</span>
          </div>

          {/* 醫院切換 */}
          <div className="flex items-center gap-2 flex-wrap mb-4">
            <button onClick={() => setTrendHosp(ALL)} className={pillCls(trendHosp === ALL)}>全部</button>
            {HOSP_ORDER.filter(h => (hospMonthly[h] ?? []).some(r => r['2026'] > 0 || r['2025'] > 0)).map(h => {
              const on = trendHosp === h;
              return (
                <button key={h} onClick={() => setTrendHosp(h)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                    on ? 'text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'}`}
                  style={on ? { background: HOSP_COLOR[h] } : undefined}>
                  <span className="w-2 h-2 rounded-full"
                    style={{ background: on ? 'rgba(255,255,255,.85)' : HOSP_COLOR[h] }} />
                  {h}
                </button>
              );
            })}
          </div>

          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={activeTrend.map(r => r.prev ? { ...r, '2026': null, 前任: r['2026'] } : r)} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={48} />
              <Tooltip content={<TrendTip />} />
              <Legend
                formatter={(v) => v === '2026' ? `2026 ${trendHosp === ALL ? '加權業績' : trendHosp}` : v === '前任' ? `前任（${TAKEOVER_PREV_REP}，不計入）` : '2025 同期'}
                wrapperStyle={{ fontSize: 12, color: '#6b7280', paddingTop: 8 }}
              />
              <Line type="monotone" dataKey="2026" stroke={trendColor} strokeWidth={2.5} isAnimationActive={false}
                dot={{ r: 4, fill: trendColor, strokeWidth: 0 }} activeDot={{ r: 6 }} />
              {activeTrend.some(r => r.prev) && (
                <Line type="monotone" dataKey="前任" stroke="#9ca3af" strokeWidth={2} isAnimationActive={false}
                  dot={{ r: 3, fill: '#fff', stroke: '#9ca3af', strokeWidth: 1.5 }} activeDot={{ r: 5 }} />
              )}
              <Line type="monotone" dataKey="2025" stroke="#d1d5db" strokeWidth={1.5} isAnimationActive={false}
                strokeDasharray="5 3" dot={{ r: 3, fill: '#d1d5db', strokeWidth: 0 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>

          <MonthlyYoyTable rows={activeTrend} partialLabel={partialMonth?.label} partialAsOf={partialMonth?.asOf}
            barColor={trendColor} scopeLabel={trendHosp === ALL ? undefined : trendHosp} />
        </div>

        {/* 醫院業績排名：年度累積 + 最新月份（排行榜列，顯示確切金額與佔比）*/}
        <div className="grid grid-cols-2 gap-4">
          <HospRankBoard title="醫院業績排名・年度累積"
            rows={ytdHospData.map(d => ({ name: d.name, rev: d['年度累積'] as number }))} />
          <HospRankBoard title={`醫院業績排名・${latest.label}`}
            rows={latestHospData.map(d => ({ name: d.name, rev: d[latest.label] as number }))} />
        </div>

        {/* 檢視模式切換 + 篩選 */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs text-gray-400 font-medium">檢視方式：</span>
            {([['month', '依月份'], ['hospital', '依醫院']] as const).map(([m, label]) => (
              <button key={m}
                onClick={() => switchMode(m)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  viewMode === m
                    ? 'bg-blue-600 text-white'
                    : 'bg-white border border-gray-200 text-gray-500 hover:border-gray-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {viewMode === 'month' ? (
            <>
              {/* 依月份：先選月份（可複選/季）→ 再選醫院看詳情 */}
              <div className="mb-3">{monthFilterBar}</div>
              <p className="text-xs text-gray-400 font-medium mb-2 uppercase tracking-wide">
                選擇醫院查看詳情（{periodLabel}{selectedMonths.length === 0 ? ' 累積' : ''}）
              </p>
              {hospPills}
            </>
          ) : (
            <>
              {/* 依醫院：先選醫院 → 看該院每月走勢 → 再選月份看詳情 */}
              <p className="text-xs text-gray-400 font-medium mb-2 uppercase tracking-wide">
                選擇醫院查看每月走勢
              </p>
              {hospPills}

              <div className="bg-white rounded-2xl border border-gray-100 p-6 mt-4">
                <h2 className="text-base font-semibold text-gray-800 mb-4">
                  {isAll ? '全部醫院' : selectedHosp} · 每月業績走勢（加權）
                </h2>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={hospTrend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip content={<ChartTip />} />
                    <Line type="monotone" dataKey="業績"
                      stroke={isAll ? '#3b82f6' : (HOSP_COLOR[selectedHosp] ?? '#3b82f6')} strokeWidth={2.5}
                      dot={{ r: 4, fill: isAll ? '#3b82f6' : (HOSP_COLOR[selectedHosp] ?? '#3b82f6'), strokeWidth: 0 }}
                      activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4">{monthFilterBar}</div>
            </>
          )}
        </div>

        {/* 品類圓餅 + 產品明細 */}
        <div className="grid grid-cols-5 gap-4">
          <div className="col-span-2 bg-white rounded-2xl border border-gray-100 p-6">
            <div className="flex items-baseline gap-2 mb-1">
              <h2 className="text-base font-semibold text-gray-800">{isAll ? '全部醫院' : selectedHosp}</h2>
              {isSharedHosp && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">共跑</span>
              )}
              {isSharedHosp && settledActive && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold"
                  title="本人支數以主管更正檔為準；整院數字保留供參考">✓ 已確認{settledSource ? `（${settledSource}）` : ''}</span>
              )}
              <span className="text-xs text-gray-400">{periodLabel}</span>
            </div>
            <p className="text-2xl font-black text-gray-900 mb-1">{fmtMoney(hospTotal)}</p>
            {isSharedHosp && (
              <p className="text-xs text-gray-400 mb-4">
                本人業績 <span className="text-gray-600 font-medium">{fmtMoney(autoTotal)}</span>
                {settledActive ? (
                  <>
                    <span className="ml-1 text-emerald-600 font-medium">· 主管已確認</span>
                    <span className="text-gray-300"> · 整院 {fmtMoney(poolGrossTotal)}</span>
                  </>
                ) : (
                  <>
                    {' ＋ 認領 '}<span className="text-emerald-600 font-medium">{fmtMoney(claimTotal)}</span>
                    <span className="text-gray-300"> · 整院可認領池 {fmtMoney(poolGrossTotal)}</span>
                  </>
                )}
              </p>
            )}
            {!isSharedHosp && <div className="mb-4" />}
            <div className="flex justify-center">
              <PieChart width={220} height={180}>
                <Pie data={catPieData} cx="50%" cy="50%"
                  innerRadius={48} outerRadius={76} paddingAngle={3} dataKey="value">
                  {catPieData.map(e => (
                    <Cell key={e.cat} fill={CAT_COLOR[e.cat] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => fmtMoney(Number(v))} />
              </PieChart>
            </div>
            <div className="space-y-1.5 mt-2">
              {catPieData.map(({ name, cat, value }) => (
                <div key={cat} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ background: CAT_COLOR[cat] }} />
                    <span className="text-gray-600">{name}</span>
                  </div>
                  <div className="flex gap-2 items-center">
                    <span className="font-semibold text-gray-900">{fmtMoney(value)}</span>
                    <span className="text-gray-400 text-xs w-8 text-right">
                      {Math.round((value / hospTotal) * 100)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="col-span-3 bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-800">產品 &amp; 使用醫師</h2>
              {selectedProd && <span className="text-xs text-gray-400">點擊產品查看醫師排行</span>}
            </div>
            {/* 登記醫師支數 > 可分配數量 → 業績會被少認（共跑）或多分攤，先在最上面講 */}
            {overAllocated.length > 0 && (
              <div className="mb-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
                <p className="font-semibold mb-1">⚠️ 有 {overAllocated.length} 項的登記醫師支數超過可分配數量</p>
                {overAllocated.map(o => (
                  <p key={o.name}>
                    {o.name}：登記 {o.used} 支
                    {o.confirmed ? `，但主管確認只有 ${o.qty} 支`
                      : o.pool ? `，但只認領 ${o.qty} 支 —— 認領沒跟著改，業績會少認` : `，超過 ${o.qty} 件`}
                  </p>
                ))}
              </div>
            )}

            {hospProds.map(prod => {
              const doctors = isAll ? [] : docsForPeriod(selectedHosp, prod.name);
              const isAddingThis = addingTo?.prod === prod.name;
              const usedQty = doctors.reduce((s, d) => s + d.qty, 0);
              const isSelected = selectedProd === prod.name;
              // 姓名比對建議：名冊中含目前輸入字串、且不完全相同者（前 6 筆）
              const nq = form.name.trim();
              const nameSuggestions = (isAddingThis && nq)
                ? doctorRoster.filter(d => d.name.includes(nq) && d.name !== nq).slice(0, 6)
                : [];
              const sv = prod as SharedProdView;
              const isAutoRow = isSharedHosp && sv.auto === true;   // 本人業績（Mars 檔），全計
              const isPoolRow = isSharedHosp && sv.auto === false;  // 整院認領池，需認領

              return (
                <div key={prod.name}
                  className={`border rounded-xl p-4 space-y-3 cursor-pointer transition-all ${
                    isSelected ? 'border-blue-300 bg-blue-50/40' : 'border-gray-100 hover:border-gray-200'
                  }`}
                  onClick={() => setSelectedProd(isSelected ? null : prod.name)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{ background: CAT_COLOR[prod.category] + '20', color: CAT_COLOR[prod.category] }}>
                        {CAT_ZH[prod.category] ?? prod.category}
                      </span>
                      <span className="font-bold text-gray-900">{prod.name}</span>
                      {isAutoRow && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">本人</span>
                      )}
                      {prod.note && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">{prod.note}</span>
                      )}
                      <span className="text-gray-400 text-sm">
                        {isAutoRow ? `本人 ${prod.qty} 件` : isPoolRow ? `整院 ${sv.grossQty} 件` : `${prod.qty} 件`}
                      </span>
                    </div>
                    <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
                      <div className="text-right">
                        <span className="font-bold text-gray-900">{fmtMoney(prod.rev)}</span>
                        {isPoolRow && (
                          <span className="block text-[11px] text-gray-400">整院 {fmtMoney(sv.gross ?? 0)}</span>
                        )}
                      </div>
                      {isPoolRow && (
                        settledActive ? (
                          <span className="text-xs text-emerald-700 whitespace-nowrap">本人 {sv.mine} 支 · 已確認</span>
                        ) : singleMonth ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-gray-500">我的</span>
                            <input
                              type="number" min={0} max={(prod as SharedProdView).grossQty}
                              value={(prod as SharedProdView).mine || 0}
                              onChange={e => handleClaim(selectedHosp, prod.name, (prod as SharedProdView).grossQty, e.target.value)}
                              style={{ color: '#111827' }}
                              className={`w-16 text-sm text-center border rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                                usedQty > prod.qty ? 'border-red-400 bg-red-50' : 'border-gray-300'
                              }`}
                            />
                            <span className="text-xs text-gray-400">支</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">我的 {(prod as SharedProdView).mine || 0} 支（選單月認領）</span>
                        )
                      )}
                      {!isAll && singleMonth && (
                        <button
                          onClick={() => {
                            if (isAddingThis) { setAddingTo(null); setEditingDoc(null); }
                            else { setAddingTo({ prod: prod.name }); setEditingDoc(null); setForm({ dept: 'GYN', name: '', qty: prod.qty - usedQty > 0 ? prod.qty - usedQty : 1, note: '' }); }
                          }}
                          className="text-xs px-3 py-1 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 font-medium whitespace-nowrap"
                        >
                          {isAddingThis ? '取消' : '+ 醫師'}
                        </button>
                      )}
                      {/* 看多月時不能直接登記 → 一鍵切到這個產品最近出現的月份再開表單 */}
                      {!isAll && !singleMonth && (() => {
                        const l = [...periods.labels].reverse().find(x => (effByLabel[x]?.hospitalProducts[selectedHosp] ?? []).some(p => p.name === prod.name));
                        return l && (
                          <button
                            onClick={() => {
                              setSelectedMonths([l]); setEditingDoc(null); setAddingTo({ prod: prod.name });
                              setForm({ dept: 'GYN', name: '', qty: 1, note: '' });
                            }}
                            className="text-xs px-3 py-1 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 font-medium whitespace-nowrap"
                            title={`醫師登記以月份為單位，會切到 ${l}`}
                          >
                            + 醫師（{l}）
                          </button>
                        );
                      })()}
                    </div>
                  </div>

                  {!isAll && doctors.length > 0 && (
                    <div className="flex flex-wrap gap-2" onClick={e => e.stopPropagation()}>
                      {doctors.map((d, i) => (
                        <div key={i} className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg ${DEPT_COLOR_MAP[d.dept] ?? 'bg-gray-100 text-gray-600'}`}>
                          <span className="font-semibold">{DEPT_LABEL[d.dept] ?? d.dept}</span>
                          <span>·</span>
                          <span>{d.name}</span>
                          <span className="opacity-60">×{d.qty}</span>
                          {d.note && (
                            <span className="ml-1 max-w-[13rem] truncate text-[11px] text-amber-700 bg-amber-100 rounded px-1.5 py-0.5"
                              title={d.note}>📝 {d.note}</span>
                          )}
                          {singleMonth && <button onClick={() => openEdit(prod.name, d)} className="ml-1 opacity-50 hover:opacity-100">✎</button>}
                          {singleMonth && <button onClick={() => handleDelete(prod.name, d)} className="opacity-40 hover:opacity-100">×</button>}
                        </div>
                      ))}
                      {usedQty < prod.qty && (
                        <span className="text-xs text-amber-500 self-center">未分配 {prod.qty - usedQty} 件</span>
                      )}
                      {usedQty > prod.qty && (
                        <span className="text-xs font-semibold text-red-600 self-center">
                          {isPoolRow
                            ? `⚠ 登記醫師 ${usedQty} 支，但只認領 ${prod.qty} 支 → 把「我的」改成 ${usedQty}`
                            : `⚠ 登記醫師 ${usedQty} 支，超過 ${prod.qty} 件`}
                        </span>
                      )}
                    </div>
                  )}

                  {isAddingThis && (
                    <div className="flex items-end gap-3 pt-1 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                      <div className="flex flex-col gap-1">
                        <label className="text-xs text-gray-600 font-medium">科別</label>
                        <select value={form.dept} onChange={e => setForm(f => ({ ...f, dept: e.target.value }))}
                          style={{ color: '#111827' }}
                          className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white">
                          {Object.entries(DEPT_LABEL).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1 flex-1 relative">
                        <label className="text-xs text-gray-600 font-medium">醫師姓名</label>
                        <input type="text" placeholder="打前幾個字，可從下方選既有醫師" value={form.name}
                          autoComplete="off"
                          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              // 有建議且尚未完全命中 → Enter 先帶入第一個建議
                              if (nameSuggestions.length > 0) {
                                const s = nameSuggestions[0];
                                setForm(f => ({ ...f, dept: s.dept, name: s.name }));
                                return;
                              }
                              (e.currentTarget.closest('.flex')?.parentElement?.querySelector('input[type="number"]') as HTMLElement)?.focus();
                            }
                          }}
                          style={{ color: '#111827' }}
                          className="text-sm placeholder:text-gray-400 border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400" />
                        {nameSuggestions.length > 0 && (
                          <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
                            <p className="px-3 py-1 text-[10px] text-gray-400 bg-gray-50 border-b border-gray-100">既有醫師（點選帶入，避免重複）</p>
                            {nameSuggestions.map(s => (
                              <button key={`${s.dept}|${s.name}`} type="button"
                                onClick={() => setForm(f => ({ ...f, dept: s.dept, name: s.name }))}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-blue-50 transition-colors">
                                <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium ${DEPT_COLOR_MAP[s.dept] ?? 'bg-gray-100 text-gray-600'}`}>
                                  {DEPT_LABEL[s.dept] ?? s.dept}
                                </span>
                                <span className="text-sm text-gray-800">{s.name}</span>
                                <span className="text-gray-300 text-xs ml-auto">{s.count} 件</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 w-20">
                        <label className="text-xs text-gray-600 font-medium">數量</label>
                        <input type="number" min={1} max={prod.qty} value={form.qty}
                          onChange={e => setForm(f => ({ ...f, qty: e.target.value }))}
                          onKeyDown={e => e.key === 'Enter' && handleAdd(prod.name)}
                          style={{ color: '#111827' }}
                          className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400" />
                      </div>
                      <div className="flex flex-col gap-1 w-56">
                        <label className="text-xs text-gray-600 font-medium">備註 <span className="text-gray-300 font-normal">選填</span></label>
                        <input type="text" placeholder="例：使用醫師待確認" value={form.note}
                          onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                          onKeyDown={e => e.key === 'Enter' && handleAdd(prod.name)}
                          style={{ color: '#111827' }}
                          className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400" />
                      </div>
                      <button onClick={() => handleAdd(prod.name)}
                        className="px-4 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 font-medium">
                        {editingDoc ? '更新' : '確認'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 客戶（醫師）業績排行 */}
        {!mounted ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <p className="text-sm text-gray-300 py-6 text-center">載入中…</p>
          </div>
        ) : (
          <DoctorRankBoard
            docs={doctorLeaderboard}
            periodMonths={periodMonths}
            periodLabel={periodLabel}
            scopeLabel={isAll ? '全部醫院' : selectedHosp}
            coverage={docCoverage}
            linkByName={docLink.byName}
            unmatched={docLink.unmatched}
          />
        )}

        {/* 醫師用量排行 */}
        {selectedProd && (
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-800">醫師用量排行</h2>
                <p className="text-sm text-gray-400 mt-0.5">{isAll ? '全部醫院' : selectedHosp} · {selectedProd}</p>
              </div>
              <button onClick={() => setSelectedProd(null)}
                className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded">
                收起
              </button>
            </div>
            {rankingDoctors.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">尚未輸入使用醫師資料</p>
            ) : (
              <div className="space-y-2">
                {rankingDoctors.map((d, i) => {
                  const maxQty = rankingDoctors[0].qty;
                  const pct = Math.round((d.qty / maxQty) * 100);
                  return (
                    <div key={i} className="flex items-center gap-4">
                      <span className={`text-sm font-bold w-5 text-right ${i === 0 ? 'text-amber-500' : i === 1 ? 'text-gray-400' : i === 2 ? 'text-orange-400' : 'text-gray-300'}`}>
                        {i + 1}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium min-w-[52px] text-center ${DEPT_COLOR_MAP[d.dept] ?? 'bg-gray-100 text-gray-600'}`}>
                        {DEPT_LABEL[d.dept] ?? d.dept}
                      </span>
                      <span className="text-sm font-semibold text-gray-800 w-24">{d.name}</span>
                      {(d as any).hosps && (
                        <span className="text-xs text-gray-400">{(d as any).hosps.join('、')}</span>
                      )}
                      <div className="flex-1 flex items-center gap-3">
                        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, background: CAT_COLOR[hospProds.find(p => p.name === selectedProd)?.category ?? ''] ?? '#3b82f6' }} />
                        </div>
                        <span className="text-sm font-bold text-gray-700 w-12 text-right">{d.qty} 件</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

function HospRankBoard({ title, rows }: { title: string; rows: { name: string; rev: number }[] }) {
  const total = rows.reduce((s, r) => s + r.rev, 0) || 1;
  const max = rows[0]?.rev || 1;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6">
      <h2 className="text-base font-semibold text-gray-800 mb-4">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-400 py-6 text-center">尚無資料</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r, i) => {
            const pct = Math.round((r.rev / total) * 100);
            const barPct = Math.max(2, Math.round((r.rev / max) * 100));
            const color = HOSP_COLOR[r.name] ?? '#94a3b8';
            return (
              <div key={r.name} className="flex items-center gap-2.5">
                <span className={`text-sm font-bold w-6 text-center shrink-0 ${i === 0 ? 'text-amber-500' : i === 1 ? 'text-gray-400' : i === 2 ? 'text-orange-400' : 'text-gray-300'}`}>
                  {i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}
                </span>
                <span className="text-sm font-semibold text-gray-800 w-16 shrink-0 truncate" title={r.name}>{r.name}</span>
                <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden min-w-[24px]">
                  <div className="h-full rounded-full transition-all" style={{ width: `${barPct}%`, background: color }} />
                </div>
                <span className="text-sm font-bold text-gray-900 w-[86px] text-right shrink-0 tabular-nums">{fmtMoney(r.rev)}</span>
                <span className="text-xs text-gray-400 w-8 text-right shrink-0">{pct}%</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── 逐月業績數字表（2026 vs 2025 同期 YoY）─────────────────────────────
type TrendRow = { label: string; '2026': number; '2025': number; yoy: number | null; prev?: boolean };   // prev＝接手前前任的業績

function MonthlyYoyTable({ rows, partialLabel, partialAsOf, barColor, scopeLabel }: {
  rows: TrendRow[]; partialLabel?: string; partialAsOf?: string; barColor?: string; scopeLabel?: string;
}) {
  if (!rows.length) return null;

  const max = Math.max(...rows.map(r => r['2026']), 1);   // 長條比例只看 2026 自身高低
  // 前任月份只顯示、不加進累計（累計＝Mars 自己的業績）
  const own = rows.filter(r => !r.prev);
  const prevSum = rows.filter(r => r.prev).reduce((s, r) => s + r['2026'], 0);
  const sum26 = own.reduce((s, r) => s + r['2026'], 0);
  const sum25 = own.reduce((s, r) => s + r['2025'], 0);
  const sumYoy = sum25 > 0 ? Math.round(((sum26 - sum25) / sum25) * 100) : null;

  const diffCls = (d: number) => d > 0 ? 'text-emerald-600' : d < 0 ? 'text-rose-500' : 'text-gray-400';
  const signed = (d: number) => (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toLocaleString('zh-TW');

  const YoyBadge = ({ v }: { v: number | null }) => {
    if (v === null) return <span className="text-gray-300">—</span>;
    const cls = v > 0
      ? 'bg-emerald-50 text-emerald-600'
      : v < 0 ? 'bg-rose-50 text-rose-500' : 'bg-gray-100 text-gray-400';
    return (
      <span className={`inline-block min-w-[58px] px-2 py-0.5 rounded-md text-xs font-bold ${cls}`}>
        {v > 0 ? '▲' : v < 0 ? '▼' : '－'} {Math.abs(v)}%
      </span>
    );
  };

  return (
    <div className="mt-5 pt-5 border-t border-gray-100">
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="text-sm font-semibold text-gray-700">逐月數字・2026 vs 2025 同期{scopeLabel ? `（${scopeLabel}）` : ''}</h3>
        {partialLabel && (
          <span className="text-xs text-amber-600">
            ※ {partialLabel}僅計至 {partialAsOf}，與 2025 整月相比會偏低
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-gray-400 border-b border-gray-100">
              <th className="text-left font-medium py-2 pr-3 w-16">月份</th>
              <th className="text-right font-medium py-2 px-3">2026 加權業績</th>
              <th className="text-right font-medium py-2 px-3">2025 同期</th>
              <th className="text-right font-medium py-2 px-3">增減</th>
              <th className="text-right font-medium py-2 pl-3 w-24">YoY</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const diff = r['2026'] - r['2025'];
              const isPartial = r.label === partialLabel;
              return (
                <tr key={r.label} className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors">
                  <td className="py-2 pr-3 text-gray-700 font-medium whitespace-nowrap">
                    {r.label}
                    {isPartial && <span className="ml-1 text-[10px] text-amber-500 font-normal">※</span>}
                    {r.prev && <span className="ml-1 text-[10px] px-1 rounded bg-gray-100 text-gray-500 font-normal">前任</span>}
                  </td>
                  <td className="py-2 px-3 text-right relative">
                    {/* 背景長條：一眼看出月份高低 */}
                    <span className="absolute inset-y-1 right-3 rounded"
                      style={{ width: `${(r['2026'] / max) * 100}%`, maxWidth: '100%',
                               background: (barColor ?? '#3b82f6') + '1f' }} />
                    <span className={`relative ${r.prev ? 'text-gray-400' : 'font-semibold text-gray-900'}`}>
                      {r['2026'].toLocaleString('zh-TW')}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right text-gray-400">
                    {r['2025'] > 0 ? r['2025'].toLocaleString('zh-TW') : '—'}
                  </td>
                  <td className={`py-2 px-3 text-right font-medium ${diffCls(diff)}`}>
                    {r['2025'] > 0 ? signed(diff) : '—'}
                  </td>
                  <td className="py-2 pl-3 text-right"><YoyBadge v={r.yoy} /></td>
                </tr>
              );
            })}
            <tr className="bg-gray-50/80">
              <td className="py-2.5 pr-3 font-bold text-gray-700 whitespace-nowrap">
                {own.length ? `累計 ${own[0].label}–${own[own.length - 1].label}` : '累計'}
                {prevSum > 0 && <div className="text-[10px] font-normal text-gray-400">前任月份 {Math.round(prevSum).toLocaleString('zh-TW')} 不計入</div>}
              </td>
              <td className="py-2.5 px-3 text-right font-black" style={{ color: barColor ?? '#2563eb' }}>{sum26.toLocaleString('zh-TW')}</td>
              <td className="py-2.5 px-3 text-right font-medium text-gray-500">{sum25.toLocaleString('zh-TW')}</td>
              <td className={`py-2.5 px-3 text-right font-bold ${diffCls(sum26 - sum25)}`}>{signed(sum26 - sum25)}</td>
              <td className="py-2.5 pl-3 text-right"><YoyBadge v={sumYoy} /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 期間 KPI 卡（本月／本季／年度），附與上一期的比較
function PeriodCard({ label, value, cmpLabel, cmpValue, note, accent, forecast }: {
  label: string; value: number; cmpLabel?: string; cmpValue?: number; note?: string; accent?: boolean;
  forecast?: { label: string; value: number; note: string; strong?: boolean }[];
}) {
  // 月中的實際值拿去跟上個「整月」比，永遠是落後、看不出真實走勢。
  // 有預估整月時，環比一律改用預估值比，並在標籤上講明是用預估比的。
  const fc = forecast?.length ? forecast : undefined;
  const cmpFrom = fc ? fc[0].value : value;
  const d = cmpValue !== undefined && cmpValue > 0 ? Math.round(((cmpFrom - cmpValue) / cmpValue) * 100) : null;
  const diff = cmpValue !== undefined ? cmpFrom - cmpValue : 0;
  return (
    <div className="rounded-2xl border border-gray-100 p-5 bg-white flex flex-col h-full">
      <p className="text-xs text-gray-400 font-medium mb-1">{label}</p>
      <p className={`text-2xl font-black ${accent ? 'text-emerald-600' : 'text-gray-900'}`}>{fmtMoney(value)}</p>
      {d !== null ? (
        <p className="text-xs mt-1.5 flex items-center gap-1.5">
          <span className={`px-1.5 py-0.5 rounded font-bold whitespace-nowrap ${
            d > 0 ? 'bg-emerald-50 text-emerald-600' : d < 0 ? 'bg-rose-50 text-rose-500' : 'bg-gray-100 text-gray-400'}`}>
            {d > 0 ? '▲' : d < 0 ? '▼' : '－'} {Math.abs(d)}%
          </span>
          <span className="text-gray-400">
            {fc && <span className="text-gray-300">預估 vs </span>}
            {cmpLabel} {fmtMoney(cmpValue!)}（{diff >= 0 ? '+' : '−'}{fmtMoney(Math.abs(diff)).slice(1)}）
          </span>
        </p>
      ) : cmpLabel ? (
        <p className="text-xs text-gray-300 mt-1.5">無{cmpLabel}可比</p>
      ) : null}
      {note && <p className="text-[11px] text-gray-400 mt-1">{note}</p>}
      {fc && (
        <div className="mt-auto pt-2 border-t border-gray-100 space-y-1">
          {fc.map(f => (
            <p key={f.label} className="text-xs">
              <span className="text-gray-400">{f.label} </span>
              <span className={`font-bold tabular-nums ${f.strong ? 'text-blue-700' : 'text-blue-600'}`}>
                {fmtMoney(f.value)}
              </span>
              <span className="text-gray-300 ml-1.5">{f.note}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

// 環比徽章（本月 vs 上月、本季 vs 上季）
function DeltaBadge({ v, base }: { v: number | null; base?: number }) {
  if (v === null) return <span className="text-gray-300 text-xs">新增</span>;
  const cls = v > 0 ? 'bg-emerald-50 text-emerald-600'
            : v < 0 ? 'bg-rose-50 text-rose-500' : 'bg-gray-100 text-gray-400';
  return (
    <span className="inline-flex flex-col items-end">
      <span className={`inline-block min-w-[56px] text-center px-2 py-0.5 rounded-md text-xs font-bold ${cls}`}>
        {v > 0 ? '▲' : v < 0 ? '▼' : '－'} {Math.abs(v)}%
      </span>
      {base !== undefined && base > 0 && (
        <span className="text-[10px] text-gray-300 mt-0.5">前期 {fmt(base)}</span>
      )}
    </span>
  );
}

// 堆疊品類圖的 tooltip
function CatTip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-semibold text-gray-700 mb-1">{label}</p>
      {payload.filter(p => p.value > 0).map(p => (
        <p key={p.name} className="flex items-center gap-2 text-gray-600">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          {CAT_ZH[p.name] ?? p.name}
          <span className="ml-auto font-medium tabular-nums">{fmtMoney(p.value)}</span>
        </p>
      ))}
      <p className="mt-1 pt-1 border-t border-gray-100 flex gap-2 text-gray-700 font-semibold">
        合計<span className="ml-auto tabular-nums">{fmtMoney(total)}</span>
      </p>
    </div>
  );
}

function KpiCard({ label, value, sub, color }: {
  label: string; value: string; sub: string; color: 'blue' | 'green';
}) {
  const t = color === 'blue' ? 'text-blue-600' : 'text-emerald-600';
  return (
    <div className="rounded-2xl border border-gray-100 p-5 bg-white flex flex-col h-full">
      <p className="text-xs text-gray-400 font-medium mb-1">{label}</p>
      <p className={`text-2xl font-black ${t}`}>{value}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  );
}
