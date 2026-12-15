/**
 * Track Record 英文功能测试（数据层 + 显示层）
 * 覆盖：schema 英文字段与条数一致性、译文补丁只允许 *En、复盘后仍可补译、按语言读取回退
 */
import { describe, it, expect } from "vitest";
import { CallSchema, UpdateSchema, OutcomeSchema, type Call, type CallRecord } from "@/lib/calls";
import {
  applyCreateCall,
  applyAppendUpdate,
  applyCloseCall,
  applySetTranslations,
  ImmutableCallError,
  CallNotFoundError,
} from "@/lib/calls-store";
import {
  pickText,
  pickList,
  callThesis,
  callCatalysts,
  updateContent,
  outcomeLessons,
} from "@/lib/calls-text";

function baseCall(over: Partial<Call> = {}): Call {
  return {
    id: "2026-11-20-huss",
    chain: "solana",
    tokenName: "Huss",
    symbol: "HUSS",
    contractAddress: "9hjBLBrc7WZW2H8UQvBAvG5WiTZotXUv2Bdcn4f4pump",
    calledAt: "2026-11-20T14:30",
    stance: "bullish",
    priceAtCall: 0.02,
    mcapAtCall: 18_000_000,
    narrative: "GTA VI 道具叙事",
    thesis: "社区复刻 + 精确 ticker 的叙事闭环",
    catalysts: ["GTA VI 发售临近"],
    risks: ["热度依赖单一事件"],
    narrativeType: "event-driven",
    horizon: "weeks",
    invalidation: "GTA VI 延期且社区热度跌破启动前水平",
    disclosure: { position: "none", sponsored: false, referral: false },
    relatedReports: [],
    tags: [],
    isHistorical: false,
    priceSource: "auto",
    ...over,
  } as Call;
}

const closeInput = {
  callId: "2026-11-20-huss",
  closedAt: "2026-11-28T10:00",
  verdict: "wrong" as const,
  priceAtClose: 0.015,
  mcapAtClose: 13_000_000,
  maxMcapAfterCall: 19_500_000,
  minMcapAfterCall: 12_000_000,
  maxDrawdown: 34,
  invalidationTriggered: true,
  lessons: "热度只维持三天，追高介入",
  priceSource: "auto" as const,
};

describe("schema：英文字段", () => {
  it("接受英文字段", () => {
    const call = CallSchema.parse(
      baseCall({
        narrativeEn: "GTA VI prop narrative",
        thesisEn: "Community remake plus exact ticker",
        catalystsEn: ["GTA VI launch approaching"],
        risksEn: ["Hype depends on a single event"],
        invalidationEn: "GTA VI delayed and hype falls below pre-launch level",
        successCriteria: "市值翻倍",
        successCriteriaEn: "Mcap doubles",
      })
    );
    expect(call.thesisEn).toBe("Community remake plus exact ticker");
    expect(call.catalystsEn).toHaveLength(1);
  });

  it("英文条数必须与中文一致", () => {
    expect(() => CallSchema.parse(baseCall({ catalystsEn: ["a", "b"] }))).toThrow(/catalystsEn/);
    expect(() => CallSchema.parse(baseCall({ risksEn: [] }))).toThrow(/risksEn/);
  });

  it("没有中文成功标准时不应有英文", () => {
    expect(() => CallSchema.parse(baseCall({ successCriteriaEn: "Mcap doubles" }))).toThrow(
      /successCriteriaEn/
    );
  });

  it("Update / Outcome 接受英文", () => {
    expect(
      UpdateSchema.parse({
        callId: "x",
        at: "2026-11-21T09:00",
        type: "note",
        content: "中文",
        contentEn: "English",
      }).contentEn
    ).toBe("English");
    expect(
      OutcomeSchema.parse({ ...closeInput, returnAtClose: -25, lessonsEn: "Hype lasted three days" })
        .lessonsEn
    ).toBe("Hype lasted three days");
  });
});

describe("applySetTranslations", () => {
  it("写入判断/更新/复盘英文，不动原判断", () => {
    let recs = applyCreateCall([], baseCall());
    recs = applyAppendUpdate(recs, {
      callId: "2026-11-20-huss",
      at: "2026-11-21T09:00",
      type: "note",
      content: "价格回踩，叙事未变",
    });
    const next = applySetTranslations(recs, "2026-11-20-huss", {
      call: {
        thesisEn: "Community remake plus exact ticker",
        catalystsEn: ["GTA VI launch approaching"],
      },
      updates: { 0: "Price pulled back, narrative intact" },
    });
    expect(next[0].call.thesisEn).toBe("Community remake plus exact ticker");
    expect(next[0].call.thesis).toBe("社区复刻 + 精确 ticker 的叙事闭环");
    expect(next[0].updates[0].contentEn).toBe("Price pulled back, narrative intact");
    expect(next[0].updates[0].content).toBe("价格回踩，叙事未变");
    /* 纯函数：不改原数组 */
    expect(recs[0].call.thesisEn).toBeUndefined();
    expect(recs[0].updates[0].contentEn).toBeUndefined();
  });

  it("补丁里出现非英文字段一律拒绝", () => {
    const recs = applyCreateCall([], baseCall());
    expect(() =>
      applySetTranslations(recs, "2026-11-20-huss", {
        call: { thesis: "改写后的论点" } as never,
      })
    ).toThrow(ImmutableCallError);
    expect(() =>
      applySetTranslations(recs, "2026-11-20-huss", {
        call: { stance: "avoid" } as never,
      })
    ).toThrow(ImmutableCallError);
  });

  it("更新下标越界 / 不存在的 call 拒绝", () => {
    const recs = applyCreateCall([], baseCall());
    expect(() =>
      applySetTranslations(recs, "2026-11-20-huss", { updates: { 3: "x" } })
    ).toThrow(CallNotFoundError);
    expect(() =>
      applySetTranslations(recs, "2099-01-01-none", { call: { thesisEn: "x" } })
    ).toThrow(CallNotFoundError);
  });

  it("复盘冻结后仍可补译（译文不是判断演进）", () => {
    const recs = applyCloseCall(applyCreateCall([], baseCall()), closeInput);
    const next = applySetTranslations(recs, "2026-11-20-huss", {
      call: { thesisEn: "Community remake plus exact ticker" },
      outcome: { lessonsEn: "Hype lasted three days" },
    });
    expect(next[0].outcome?.lessonsEn).toBe("Hype lasted three days");
    expect(next[0].outcome?.lessons).toBe("热度只维持三天，追高介入");
    expect(next[0].outcome?.returnAtClose).toBeCloseTo(-25, 5);
  });

  it("未复盘时拒绝写复盘英文；复盘只允许 lessonsEn", () => {
    const open = applyCreateCall([], baseCall());
    expect(() =>
      applySetTranslations(open, "2026-11-20-huss", { outcome: { lessonsEn: "x" } })
    ).toThrow(CallNotFoundError);
    const closed = applyCloseCall(open, closeInput);
    expect(() =>
      applySetTranslations(closed, "2026-11-20-huss", {
        outcome: { verdict: "correct" } as never,
      })
    ).toThrow(ImmutableCallError);
  });

  it("条数对不上的译文进不了库", () => {
    const recs = applyCreateCall([], baseCall());
    expect(() =>
      applySetTranslations(recs, "2026-11-20-huss", { call: { catalystsEn: ["a", "b"] } })
    ).toThrow();
  });
});

describe("calls-text：按语言读取", () => {
  const record: CallRecord = {
    call: baseCall({
      thesisEn: "Community remake plus exact ticker",
      catalystsEn: ["GTA VI launch approaching"],
    }),
    updates: [
      {
        callId: "2026-11-20-huss",
        at: "2026-11-21T09:00",
        type: "note",
        content: "价格回踩",
        contentEn: "Price pulled back",
      },
      { callId: "2026-11-20-huss", at: "2026-11-22T09:00", type: "note", content: "叙事未变" },
    ],
    outcome: { ...closeInput, returnAtClose: -25, lessonsEn: "Hype lasted three days" },
  };

  it("英文页优先英文，中文页始终中文", () => {
    expect(callThesis(record.call, "en")).toBe("Community remake plus exact ticker");
    expect(callThesis(record.call, "zh")).toBe("社区复刻 + 精确 ticker 的叙事闭环");
    expect(updateContent(record.updates[0], "en")).toBe("Price pulled back");
    expect(outcomeLessons(record.outcome!, "en")).toBe("Hype lasted three days");
  });

  it("缺英文或条数不符时回退中文（不显示半截英文）", () => {
    expect(updateContent(record.updates[1], "en")).toBe("叙事未变");
    expect(pickText("中文", "   ", "en")).toBe("中文");
    expect(pickText("中文", undefined, "en")).toBe("中文");
    expect(pickList(["甲", "乙"], ["A"], "en")).toEqual(["甲", "乙"]);
    expect(callCatalysts(record.call, "en")).toEqual(["GTA VI launch approaching"]);
  });
});
