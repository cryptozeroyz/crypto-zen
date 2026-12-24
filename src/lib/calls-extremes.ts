/**
 * calls-extremes.ts —— 判断后区间高低点与最大回撤（复盘口径的唯一实现）
 *
 * 口径（后台复盘、AI 复盘草稿、回填脚本共用，避免各算各的）：
 * - 时间窗 = [calledAt, closedAt]，一律按 +08:00 解析；日线粒度，
 *   蜡烛区间 [t, t+1 天) 与窗口有交集即计入（含判断当日与复盘当日）；
 * - 价格序列 = [判断时价格, 窗口内各日收盘价]；
 * - 判断后最高/最低市值 = 判断时市值 × 序列最大/最小值 ÷ 判断时价格；
 * - 最大回撤 = 该序列上的峰谷最大跌幅（百分比 0–100，峰值从判断时价格起算）。
 *
 * K 线不可用（链未收录 / 池子无数据 / 窗口内没有日线）时返回 null，
 * 绝不用 0 冒充「没有回撤」——0 只表示价格从未跌破此前峰值。
 */

import { fetchGeckoDailyCandlesWindow, type Candle } from "@/lib/gecko";
import type { Call } from "@/lib/calls";

const DAY = 86_400;
export const CALL_TZ_OFFSET = "+08:00";

/** 分钟级 ISO（2026-11-20T14:30 或 2026-11-20T14:30:00）→ unix 秒；无时区时按 +08:00 */
export function callEpochSec(iso: string): number | null {
  const raw = String(iso ?? "").trim();
  if (!raw) return null;
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2}))?$/.exec(raw);
  const t = Date.parse(m ? `${m[1]}:${m[2] ?? "00"}${CALL_TZ_OFFSET}` : raw);
  return Number.isNaN(t) ? null : Math.floor(t / 1000);
}

/** 窗口内蜡烛：蜡烛区间 [t, t+1 天) 与 [from, to] 有交集（零长度窗口取包含该时刻的那根） */
export function windowCandles(candles: Candle[], fromSec: number, toSec: number): Candle[] {
  const to = Math.max(toSec, fromSec);
  return candles.filter(
    (c) => Number.isFinite(c.c) && c.c > 0 && c.t + DAY > fromSec && c.t < to
  );
}

/**
 * 价格尺度自检：K 线与记录价格不在同一量级时返回 false。
 *
 * 典型场景：pairAddress 指向另一个池子 / 另一个同名合约 / 小数位不同，
 * 此时用 K 线算出的高低点与回撤全是错的（例如记录价 0.00077、池子价 168）。
 * 宁可退回人工填写，也不要把错尺度的数字写进复盘。
 */
export function priceScaleOk(closes: number[], priceAtCall: number, priceAtClose?: number): boolean {
  const usable = closes.filter((c) => Number.isFinite(c) && c > 0);
  if (usable.length === 0) return false;
  const within = (a: number, b: number) => a > 0 && b > 0 && a / b <= 10 && b / a <= 10;
  if (!within(usable[0], priceAtCall)) return false;
  if (priceAtClose && priceAtClose > 0 && !within(usable[usable.length - 1], priceAtClose)) return false;
  return true;
}

export interface PostCallExtremes {
  maxMcapAfterCall: number;
  minMcapAfterCall: number;
  /** 峰谷最大跌幅，百分比 0–100 */
  maxDrawdown: number;
  /** 窗口内用到的日线根数 */
  samples: number;
}

/** 由价格序列算高低点与最大回撤；序列只有判断时价格（无日线）时返回 null */
export function computePostCallExtremes(input: {
  priceAtCall: number;
  mcapAtCall: number;
  closes: number[];
}): PostCallExtremes | null {
  const { priceAtCall, mcapAtCall, closes } = input;
  if (!(priceAtCall > 0) || !(mcapAtCall > 0)) return null;
  const path = [priceAtCall, ...closes.filter((c) => Number.isFinite(c) && c > 0)];
  if (path.length < 2) return null;
  let peak = path[0];
  let maxDd = 0;
  for (const price of path) {
    if (price > peak) peak = price;
    const dd = (1 - price / peak) * 100;
    if (dd > maxDd) maxDd = dd;
  }
  return {
    maxMcapAfterCall: Math.round((mcapAtCall * Math.max(...path)) / priceAtCall),
    minMcapAfterCall: Math.round((mcapAtCall * Math.min(...path)) / priceAtCall),
    maxDrawdown: Math.round(maxDd * 100) / 100,
    samples: path.length - 1,
  };
}

/**
 * 按 K 线取判断后高低点与最大回撤；不可用时返回 null。
 * priceAtClose 传入时会做价格尺度自检（见 priceScaleOk），尺度对不上同样返回 null。
 */
export async function fetchPostCallExtremes(
  call: Pick<Call, "chain" | "pairAddress" | "priceAtCall" | "mcapAtCall" | "calledAt">,
  closedAt: string,
  priceAtClose?: number
): Promise<PostCallExtremes | null> {
  const from = callEpochSec(call.calledAt);
  const to = callEpochSec(closedAt);
  if (from === null || to === null || !call.pairAddress) return null;
  const candles = await fetchGeckoDailyCandlesWindow(call.chain, call.pairAddress, from, to).catch(
    () => []
  );
  const closes = windowCandles(candles, from, to).map((c) => c.c);
  if (!priceScaleOk(closes, call.priceAtCall, priceAtClose)) return null;
  return computePostCallExtremes({
    priceAtCall: call.priceAtCall,
    mcapAtCall: call.mcapAtCall,
    closes,
  });
}
