/**
 * calls-extremes 测试：时间窗切片、高低点与最大回撤口径、统计对 null 回撤的处理
 */
import { describe, it, expect } from "vitest";
import { callEpochSec, computePostCallExtremes, priceScaleOk, windowCandles } from "@/lib/calls-extremes";
import { computeStats } from "@/lib/calls-stats";
import type { Candle } from "@/lib/gecko";
import type { Call, CallRecord } from "@/lib/calls";

const DAY = 86_400;
const candle = (t: number, c: number): Candle => ({ t, o: c, h: c, l: c, c, v: 0 });

describe("callEpochSec", () => {
  it("分钟级 ISO 一律按 +08:00 解析（16 位与 19 位等价）", () => {
    const a = callEpochSec("2026-11-20T14:30");
    const b = callEpochSec("2026-11-20T14:30:00");
    expect(a).toBe(b);
    expect(a).toBe(Math.floor(Date.parse("2026-11-20T14:30:00+08:00") / 1000));
  });

  it("空值与非法值返回 null", () => {
    expect(callEpochSec("")).toBeNull();
    expect(callEpochSec("not-a-date")).toBeNull();
  });
});

describe("windowCandles", () => {
  const d0 = 1_795_000_000;
  const candles = [candle(d0, 1), candle(d0 + DAY, 2), candle(d0 + 2 * DAY, 3)];

  it("只取蜡烛区间与窗口有交集的日线", () => {
    const got = windowCandles(candles, d0 + DAY + 3600, d0 + DAY + 7200);
    expect(got.map((c) => c.c)).toEqual([2]);
  });

  it("零长度窗口（判断与复盘同一时刻）取包含该时刻的那根", () => {
    const got = windowCandles(candles, d0 + DAY + 3600, d0 + DAY + 3600);
    expect(got.map((c) => c.c)).toEqual([2]);
  });

  it("收盘价非法的蜡烛被剔除", () => {
    const bad = [candle(d0, 0), candle(d0 + DAY, Number.NaN), candle(d0 + 2 * DAY, 3)];
    expect(windowCandles(bad, d0 - DAY, d0 + 3 * DAY).map((c) => c.c)).toEqual([3]);
  });
});

describe("computePostCallExtremes", () => {
  it("单调上涨：回撤 0，最高市值按序列最大值，最低价为判断时市值", () => {
    const r = computePostCallExtremes({ priceAtCall: 1, mcapAtCall: 1_000_000, closes: [2, 3] });
    expect(r).not.toBeNull();
    expect(r!.maxDrawdown).toBe(0);
    expect(r!.maxMcapAfterCall).toBe(3_000_000);
    expect(r!.minMcapAfterCall).toBe(1_000_000);
    expect(r!.samples).toBe(2);
  });

  it("冲高回落：回撤按峰值起算（2 → 1.5 = 25%）", () => {
    const r = computePostCallExtremes({ priceAtCall: 1, mcapAtCall: 1_000_000, closes: [2, 1.5] });
    expect(r!.maxDrawdown).toBe(25);
    expect(r!.maxMcapAfterCall).toBe(2_000_000);
    expect(r!.minMcapAfterCall).toBe(1_000_000);
  });

  it("从判断时价格直接下跌：峰值就是进场价", () => {
    const r = computePostCallExtremes({ priceAtCall: 1, mcapAtCall: 1_000_000, closes: [0.5] });
    expect(r!.maxDrawdown).toBe(50);
    expect(r!.maxMcapAfterCall).toBe(1_000_000);
    expect(r!.minMcapAfterCall).toBe(500_000);
  });

  it("没有可用日线或价格非法时返回 null（不冒充 0）", () => {
    expect(computePostCallExtremes({ priceAtCall: 1, mcapAtCall: 1_000_000, closes: [] })).toBeNull();
    expect(computePostCallExtremes({ priceAtCall: 1, mcapAtCall: 1_000_000, closes: [Number.NaN, 0] })).toBeNull();
    expect(computePostCallExtremes({ priceAtCall: 0, mcapAtCall: 1_000_000, closes: [1] })).toBeNull();
  });
});

describe("priceScaleOk", () => {
  it("首根对判断时价、末根对复盘价都在 10 倍内才算同一尺度", () => {
    expect(priceScaleOk([1, 2, 3], 1, 3)).toBe(true);
    expect(priceScaleOk([1, 2], 1)).toBe(true);
    expect(priceScaleOk([0.2, 0.1], 1, 0.1)).toBe(true);
  });

  it("换池 / 换合约 / 小数位不同导致的量级错位一律拒绝", () => {
    expect(priceScaleOk([219552, 210591], 1, 0.96)).toBe(false);
    expect(priceScaleOk([1, 2], 1, 40)).toBe(false);
    expect(priceScaleOk([], 1)).toBe(false);
  });
});

describe("computeStats 对 null 回撤的处理", () => {
  const call = (id: string): Call => ({
    id,
    chain: "solana",
    tokenName: "A",
    symbol: "A",
    contractAddress: "9hjBLBrc7WZW2H8UQvBAvG5WiTZotXUv2Bdcn4f4pump",
    calledAt: "2026-11-01T10:00",
    stance: "bullish",
    priceAtCall: 0.01,
    mcapAtCall: 1_000_000,
    narrative: "n",
    thesis: "t",
    catalysts: [],
    risks: [],
    narrativeType: "other",
    horizon: "weeks",
    invalidation: "i",
    disclosure: { position: "none", sponsored: false, referral: false },
    relatedReports: [],
    tags: [],
    isHistorical: false,
    priceSource: "auto",
  } as Call);

  const closed = (id: string, dd: number | null): CallRecord => ({
    call: call(id),
    updates: [],
    outcome: {
      callId: id,
      closedAt: "2026-11-10T10:00",
      verdict: "wrong",
      priceAtClose: 0.008,
      mcapAtClose: 800_000,
      maxMcapAfterCall: 1_200_000,
      minMcapAfterCall: 400_000,
      returnAtClose: -20,
      maxDrawdown: dd,
      invalidationTriggered: true,
      lessons: "l",
      priceSource: "auto",
    },
  });

  it("null 回撤不进中位数，样本数单独计", () => {
    const s = computeStats([closed("2026-11-01-a", 30), closed("2026-11-02-b", null), closed("2026-11-03-c", 60)]);
    expect(s.medianMaxDrawdown).toBe(45);
    expect(s.nDrawdown).toBe(2);
    expect(s.nReturn).toBe(3);
    expect(s.resolved).toBe(3);
  });

  it("全部为 null 时回撤中位数为 null", () => {
    const s = computeStats([closed("2026-11-01-a", null)]);
    expect(s.medianMaxDrawdown).toBeNull();
    expect(s.nDrawdown).toBe(0);
  });
});
