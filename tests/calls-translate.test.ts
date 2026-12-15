/**
 * calls-translate.ts 单元测试
 * 覆盖：一次调用打包翻译、无中文字段原样沿用、缺字段/条数不符丢弃、
 * 围栏 JSON 解析、未配置 AI 直接抛错、总预算硬超时、整条记录补丁
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  chatCompletion: vi.fn(),
  aiConfigured: vi.fn(() => true),
}));

vi.mock("@/lib/ai", () => ({
  aiConfigured: mocks.aiConfigured,
  chatCompletion: mocks.chatCompletion,
}));

import {
  translateFields,
  translateRecord,
  recordSourceFields,
  buildTranslationPatch,
  applyCallTranslation,
  hasCjk,
  TranslationUnavailableError,
} from "@/lib/calls-translate";
import { TranslateTimeoutError } from "@/lib/translate";
import type { Call, CallRecord } from "@/lib/calls";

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

function baseRecord(over: Partial<CallRecord> = {}): CallRecord {
  return {
    call: baseCall(),
    updates: [
      {
        callId: "2026-11-20-huss",
        at: "2026-11-21T09:00",
        type: "note",
        content: "价格回踩，叙事未变",
      },
    ],
    outcome: null,
    ...over,
  };
}

beforeEach(() => {
  mocks.aiConfigured.mockReturnValue(true);
  mocks.chatCompletion.mockReset();
});

describe("hasCjk", () => {
  it("识别中文", () => {
    expect(hasCjk("价格回踩")).toBe(true);
    expect(hasCjk("Price pulled back")).toBe(false);
    expect(hasCjk("$HUSS 0x1234")).toBe(false);
  });
});

describe("translateFields", () => {
  it("一次调用打包全部待译字段；无中文的字段原样沿用且不进 prompt", async () => {
    mocks.chatCompletion.mockResolvedValue({
      content: JSON.stringify({
        thesis: "Community remake plus exact ticker",
        catalysts: ["GTA VI launch approaching"],
      }),
      model: "m",
      usage: null,
    });
    const r = await translateFields({
      thesis: "社区复刻 + 精确 ticker 的叙事闭环",
      catalysts: ["GTA VI 发售临近"],
      note: "Already English",
    });
    expect(mocks.chatCompletion).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(mocks.chatCompletion.mock.calls[0][0].messages[1].content);
    expect(Object.keys(sent).sort()).toEqual(["catalysts", "thesis"]);
    expect(r.values.thesis).toBe("Community remake plus exact ticker");
    expect(r.values.catalysts).toEqual(["GTA VI launch approaching"]);
    expect(r.values.note).toBe("Already English");
    expect(r.aiFields).toBe(2);
    expect(r.passthroughFields).toBe(1);
  });

  it("全部字段无中文时不调用 AI", async () => {
    const r = await translateFields({ thesis: "All English", catalysts: ["A", "B"] });
    expect(mocks.chatCompletion).not.toHaveBeenCalled();
    expect(r.aiFields).toBe(0);
    expect(r.passthroughFields).toBe(2);
  });

  it("缺字段 / 数组条数不符 → 该字段丢弃（不写脏数据）", async () => {
    mocks.chatCompletion.mockResolvedValue({
      content: JSON.stringify({ thesis: "Translated", catalysts: ["only one"] }),
      model: "m",
      usage: null,
    });
    const r = await translateFields({
      thesis: "论点",
      catalysts: ["甲", "乙"],
      invalidation: "证伪",
    });
    expect(r.values.thesis).toBe("Translated");
    expect(r.values.catalysts).toBeUndefined();
    expect(r.values.invalidation).toBeUndefined();
  });

  it("带 ```json 围栏也能解析", async () => {
    mocks.chatCompletion.mockResolvedValue({
      content: "```json\n{\"thesis\": \"Translated\"}\n```",
      model: "m",
      usage: null,
    });
    const r = await translateFields({ thesis: "论点" });
    expect(r.values.thesis).toBe("Translated");
  });

  it("返回非 JSON 时抛错", async () => {
    mocks.chatCompletion.mockResolvedValue({ content: "sorry, I cannot", model: "m", usage: null });
    await expect(translateFields({ thesis: "论点" })).rejects.toThrow(/JSON/);
  });

  it("未配置 AI 时直接抛 TranslationUnavailableError，且不调用 AI", async () => {
    mocks.aiConfigured.mockReturnValue(false);
    await expect(translateFields({ thesis: "论点" })).rejects.toBeInstanceOf(
      TranslationUnavailableError
    );
    expect(mocks.chatCompletion).not.toHaveBeenCalled();
  });

  it("AI 卡死时按总预算硬超时", async () => {
    mocks.chatCompletion.mockImplementation(() => new Promise(() => {}));
    await expect(
      translateFields({ thesis: "论点" }, { budgetMs: 80, callTimeoutMs: 50 })
    ).rejects.toBeInstanceOf(TranslateTimeoutError);
  });
});

describe("recordSourceFields / buildTranslationPatch", () => {
  it("默认跳过已有英文，force=true 全部重翻", () => {
    const record = baseRecord({
      call: baseCall({ thesisEn: "Already translated" }),
      updates: [
        {
          callId: "2026-11-20-huss",
          at: "2026-11-21T09:00",
          type: "note",
          content: "价格回踩",
          contentEn: "Pulled back",
        },
      ],
    });
    const plan = recordSourceFields(record);
    expect(plan.thesis).toBeUndefined();
    expect(plan.narrative).toBe("GTA VI 道具叙事");
    expect(plan["update:0"]).toBeUndefined();
    expect(Object.keys(recordSourceFields(record, { force: true }))).toContain("thesis");
  });

  it("更新按下标、复盘写 lessons、未复盘不写 lessons", () => {
    const open = baseRecord();
    const p1 = buildTranslationPatch(open, {
      "update:0": "Price pulled back",
      lessons: "Hype lasted three days",
    });
    expect(p1.patch.updates).toEqual({ 0: "Price pulled back" });
    /* 未复盘：lessons 不在待译计划内，传入的译文被直接忽略（不会误写复盘） */
    expect(p1.patch.outcome).toBeUndefined();
    expect(p1.missing).not.toContain("lessons");
    /* 计划内但没给译文的判断字段记为缺失 */
    expect(p1.missing).toEqual(expect.arrayContaining(["thesis", "invalidation"]));

    const closed = baseRecord({
      outcome: {
        callId: "2026-11-20-huss",
        closedAt: "2026-11-28T10:00",
        verdict: "wrong",
        priceAtClose: 0.015,
        mcapAtClose: 13_000_000,
        maxMcapAfterCall: 19_500_000,
        minMcapAfterCall: 12_000_000,
        returnAtClose: -25,
        maxDrawdown: 34,
        invalidationTriggered: true,
        lessons: "热度只维持三天",
        priceSource: "auto",
      },
    });
    const p2 = buildTranslationPatch(closed, { lessons: "Hype lasted three days" });
    expect(p2.patch.outcome).toEqual({ lessonsEn: "Hype lasted three days" });
  });

  it("applyCallTranslation 记录缺失字段并截断超长译文", () => {
    const call = baseCall();
    const r = applyCallTranslation(call, {
      narrative: "x".repeat(500),
      thesis: 123 as unknown as string,
    });
    expect(r.patch.narrativeEn).toHaveLength(200);
    expect(r.patch.thesisEn).toBeUndefined();
    expect(r.missing).toEqual(
      expect.arrayContaining(["thesis", "invalidation", "catalysts", "risks"])
    );
  });
});

describe("translateRecord", () => {
  it("整条记录一次调用产出可入库补丁", async () => {
    mocks.chatCompletion.mockResolvedValue({
      content: JSON.stringify({
        narrative: "GTA VI prop narrative",
        thesis: "Community remake plus exact ticker",
        catalysts: ["GTA VI launch approaching"],
        risks: ["Hype depends on a single event"],
        invalidation: "GTA VI delayed and hype falls below pre-launch level",
        "update:0": "Price pulled back, narrative intact",
      }),
      model: "m",
      usage: null,
    });
    const r = await translateRecord(baseRecord());
    expect(mocks.chatCompletion).toHaveBeenCalledTimes(1);
    expect(r.patch.call?.thesisEn).toBe("Community remake plus exact ticker");
    expect(r.patch.call?.catalystsEn).toEqual(["GTA VI launch approaching"]);
    expect(r.patch.updates).toEqual({ 0: "Price pulled back, narrative intact" });
    expect(r.missing).toEqual([]);
  });

  it("AI 报错时原样抛出（由调用方决定跳过）", async () => {
    mocks.chatCompletion.mockRejectedValue(new Error("AI HTTP 401"));
    await expect(translateRecord(baseRecord())).rejects.toThrow("AI HTTP 401");
  });
});
