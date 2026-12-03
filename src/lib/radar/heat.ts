/**
 * heat.ts —— 叙事热度分与生命周期（纯函数，无 IO，全部可单测）
 * 公式与规则公开在 /radar/methodology（E-E-A-T：可解释、可复现，不用黑盒打分）。
 *
 * heat = 100 × ( 0.40×norm(log10(volume24h+1))
 *              + 0.25×norm(mcap加权change24h, 截断±100)
 *              + 0.15×norm(log10(liquidity+1))
 *              + 0.10×norm(tokenCount)
 *              + 0.10×norm(boostCount) )
 * norm = 当次全部活跃叙事的横截面 min-max；某因子全员相同：值>0 → 1，全 0 → 0。
 * 无已确认代币的叙事 heat 恒为 0。
 */

export interface NarrativeMetrics {
  narrativeId: number;
  volume24h: number;
  mcapSum: number;
  liquiditySum: number;
  tokenCount: number;
  boostCount: number;
  /** mcap 加权平均 24h 涨跌幅（%） */
  changeWeighted: number;
}

export interface HeatFactors {
  volume: number;
  change: number;
  liquidity: number;
  tokenCount: number;
  boost: number;
}

export interface HeatResult {
  heat: number;
  factors: HeatFactors;
  /** 尘埃门槛：24h 成交量 < $1,000 且流动性 < $500 的叙事热度封顶 10（防稀疏期虚高） */
  dustCapped: boolean;
}

const DUST_VOLUME = 1000;
const DUST_LIQUIDITY = 500;

const W = { volume: 0.4, change: 0.25, liquidity: 0.15, tokenCount: 0.1, boost: 0.1 } as const;

/** 横截面 min-max 归一化函数 */
function makeNorm(values: number[]): (v: number) => number {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return () => 0;
  if (max === min) return (v) => (v > 0 ? 1 : 0);
  return (v) => (v - min) / (max - min);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function computeHeatScores(list: NarrativeMetrics[]): Map<number, HeatResult> {
  const out = new Map<number, HeatResult>();
  if (list.length === 0) return out;

  const nVolume = makeNorm(list.map((m) => Math.log10(m.volume24h + 1)));
  const nChange = makeNorm(list.map((m) => clamp(m.changeWeighted, -100, 100)));
  const nLiq = makeNorm(list.map((m) => Math.log10(m.liquiditySum + 1)));
  const nCount = makeNorm(list.map((m) => m.tokenCount));
  const nBoost = makeNorm(list.map((m) => m.boostCount));

  for (const m of list) {
    if (m.tokenCount === 0) {
      out.set(m.narrativeId, { heat: 0, factors: { volume: 0, change: 0, liquidity: 0, tokenCount: 0, boost: 0 }, dustCapped: false });
      continue;
    }
    const factors: HeatFactors = {
      volume: nVolume(Math.log10(m.volume24h + 1)),
      change: nChange(clamp(m.changeWeighted, -100, 100)),
      liquidity: nLiq(Math.log10(m.liquiditySum + 1)),
      tokenCount: nCount(m.tokenCount),
      boost: nBoost(m.boostCount),
    };
    let heat =
      100 *
      (W.volume * factors.volume +
        W.change * factors.change +
        W.liquidity * factors.liquidity +
        W.tokenCount * factors.tokenCount +
        W.boost * factors.boost);
    const dustCapped = m.volume24h < DUST_VOLUME && m.liquiditySum < DUST_LIQUIDITY;
    if (dustCapped) heat = Math.min(heat, 10);
    out.set(m.narrativeId, { heat: Math.round(heat * 10) / 10, factors, dustCapped });
  }
  return out;
}

/* ---------------- 生命周期 ---------------- */

export type Lifecycle = "collecting" | "emerging" | "heating" | "peaking" | "cooling" | "dormant";

export const LIFECYCLE_LABEL: Record<Lifecycle, { en: string; zh: string }> = {
  collecting: { en: "Collecting", zh: "采集中" },
  emerging: { en: "Emerging", zh: "萌芽" },
  heating: { en: "Heating", zh: "升温" },
  peaking: { en: "Peaking", zh: "爆发" },
  cooling: { en: "Cooling", zh: "退潮" },
  dormant: { en: "Dormant", zh: "沉寂" },
};

/** 样本不足判定线：快照点 < 8（≈2 小时）或（叙事年龄 < 24h 且点 < 16）→ 不出阶段结论 */
const COLLECTING_MIN_POINTS = 8;
const COLLECTING_YOUNG_POINTS = 16;

export interface HeatPoint {
  ts: number; // unix 秒
  heat: number;
}

const DAY = 86400;

function meanInWindow(points: HeatPoint[], from: number, to: number): number | null {
  const xs = points.filter((p) => p.ts >= from && p.ts < to).map((p) => p.heat);
  if (!xs.length) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/**
 * 生命周期判定（按序命中即返回）：
 * 0. collecting：历史样本不足（P1-3：禁止样本不足强行判断生命周期）
 * 1. dormant：叙事年龄 > 7 天且最近 7 天最高 heat < 15（凉透一周）
 * 2. emerging：年龄 ≤ 14 天且 heat ≥ 15 且较低点翻倍以上（低位起跳）
 * 3. peaking：heat ≥ 历史峰值 80% 且峰值 ≥ 40 且近 2 日增速停滞
 * 4. heating：7 日斜率 > 0；否则 cooling
 */
export function classifyLifecycle(points: HeatPoint[], now: number, createdAt: number): Lifecycle {
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  const cur = sorted.length ? sorted[sorted.length - 1].heat : 0;
  const ageDays = Math.max(0, (now - createdAt) / DAY);

  if (sorted.length < COLLECTING_MIN_POINTS || (ageDays < 1 && sorted.length < COLLECTING_YOUNG_POINTS)) {
    return "collecting";
  }

  const weekAgo = now - 7 * DAY;
  const window7d = sorted.filter((p) => p.ts >= weekAgo);
  const max7d = Math.max(...window7d.map((p) => p.heat), 0);
  if (ageDays > 7 && max7d < 15) return "dormant";

  const minWindow = Math.min(...window7d.map((p) => p.heat));
  if (ageDays <= 14 && cur >= 15 && (minWindow === 0 || cur >= 1.5 * minWindow)) {
    return "emerging";
  }

  const peak = Math.max(...sorted.map((p) => p.heat));
  const recent = meanInWindow(sorted, now - DAY, now + 1) ?? cur;
  const base = meanInWindow(sorted, weekAgo, weekAgo + DAY) ?? sorted[0].heat;
  const slope = recent - base;

  /* peaking 的「停滞」看近 2 日变化（周斜率在刚登顶时必然为正，会误判成 heating） */
  const ref2d = [...sorted].reverse().find((p) => p.ts <= now - 2 * DAY) ?? sorted[0];
  const delta2d = cur - ref2d.heat;
  if (peak >= 40 && cur >= 0.8 * peak && delta2d <= 0.05 * peak) return "peaking";
  return slope > 0 ? "heating" : "cooling";
}
