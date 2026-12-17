import { describe, expect, it } from "vitest";
import type { Call, CallRecord, CallUpdate, Outcome } from "@/lib/calls";
import {
  isStanceOnlyUpdate,
  latestResearchEvent,
  researchEvents,
  researchEventText,
  sortRecordsByActivity,
  stanceChangeOf,
} from "@/lib/research-events";

function makeRecord(overrides: {
  call?: Partial<Call>;
  updates?: CallUpdate[];
  outcome?: Outcome | null;
} = {}): CallRecord {
  return {
    call: {
      id: "2026-12-14-weights",
      chain: "solana",
      tokenName: "Weights",
      symbol: "WEIGHTS",
      contractAddress: "9hjBLBrc7WZW2H8UQvBAvG5WiTZotXUv2Bdcn4f4pump",
      calledAt: "2026-12-14T16:31",
      stance: "bullish",
      priceAtCall: 0.001,
      mcapAtCall: 1_000_000,
      narrative: "narrative",
      thesis: "original thesis",
      catalysts: [],
      risks: [],
      narrativeType: "ai",
      horizon: "days",
      invalidation: "invalidation",
      disclosure: { position: "holding", sponsored: false, referral: false },
      relatedReports: [],
      tags: [],
      isHistorical: false,
      priceSource: "auto",
      ...overrides.call,
    },
    updates: overrides.updates ?? [],
    outcome: overrides.outcome ?? null,
  };
}

function stanceUpdate(at = "2026-12-14T16:33", content = "立场调整 stance: watch → bullish"): CallUpdate {
  return { callId: "2026-12-14-weights", at, type: "thesis-change", content };
}

function outcome(closedAt = "2026-12-15T10:00"): Outcome {
  return {
    callId: "2026-12-14-weights",
    closedAt,
    verdict: "wrong",
    priceAtClose: 0.0005,
    mcapAtClose: 500_000,
    maxMcapAfterCall: 1_200_000,
    minMcapAfterCall: 400_000,
    returnAtClose: -50,
    maxDrawdown: 60,
    invalidationTriggered: true,
    lessons: "lesson",
    priceSource: "auto",
  };
}

describe("research event derivation", () => {
  it("parses a recorded stance change without inventing an initial stance", () => {
    const update = stanceUpdate();
    expect(stanceChangeOf(update)).toEqual({ from: "watch", to: "bullish" });
    expect(isStanceOnlyUpdate(update)).toBe(true);
    const record = makeRecord({ updates: [update] });
    const latest = latestResearchEvent(record);
    expect(latest.fromStance).toBe("watch");
    expect(latest.toStance).toBe("bullish");
    expect(researchEventText(record, latest, "zh")).toBe("");
    expect(researchEventText(record, researchEvents(record).at(-1)!, "zh")).toBe("original thesis");
  });

  it("keeps a real reason attached to a stance change", () => {
    const update = stanceUpdate(undefined, "开发者交付了新版本 stance: watch → bullish");
    expect(isStanceOnlyUpdate(update)).toBe(false);
    const record = makeRecord({ updates: [update] });
    expect(researchEventText(record, latestResearchEvent(record), "zh")).toContain("新版本");
  });

  it("uses outcome before update before call at the same timestamp", () => {
    const at = "2026-12-15T10:00";
    const record = makeRecord({
      call: { calledAt: at },
      updates: [stanceUpdate(at)],
      outcome: outcome(at),
    });
    expect(researchEvents(record).map((event) => event.kind)).toEqual([
      "outcome",
      "update",
      "call",
    ]);
  });

  it("keeps a legacy update that happened after the outcome as the latest activity", () => {
    const record = makeRecord({
      updates: [stanceUpdate("2026-12-16T09:00", "复盘后的补充")],
      outcome: outcome(),
    });
    expect(latestResearchEvent(record).kind).toBe("update");
    expect(latestResearchEvent(record).at).toBe("2026-12-16T09:00");
  });

  it("sorts records reproducibly and keeps historical flags on the source record", () => {
    const older = makeRecord({ call: { id: "2026-12-01-a", calledAt: "2026-12-01T10:00", isHistorical: true } });
    const newer = makeRecord({ call: { id: "2026-12-02-b", calledAt: "2026-12-02T10:00" } });
    expect(sortRecordsByActivity([older, newer]).map((record) => record.call.id)).toEqual([
      "2026-12-02-b",
      "2026-12-01-a",
    ]);
    expect(sortRecordsByActivity([older, newer])[1].call.isHistorical).toBe(true);
  });
});

describe("research display notes", () => {
  it("turns trading instructions into observation summaries without changing source records", async () => {
    const { researchEventDisplayText } = await import("@/lib/research-events");
    const pois = makeRecord({
      call: { symbol: "POIS" },
      updates: [{ callId: "x", at: "2026-12-16T10:00", type: "note", content: "现在刚从 $3.77M 砸下来，不要在半山腰急着接。" }],
    });
    expect(researchEventDisplayText(pois, latestResearchEvent(pois), "zh")).toContain("成交量是否也在下降");
    expect(pois.updates[0].content).toContain("不要在半山腰急着接");

    const claudia = makeRecord({
      call: { symbol: "CLAUDIA" },
      updates: [{ callId: "x", at: "2026-12-16T10:00", type: "note", content: "极易触发二波主升浪" }],
    });
    expect(researchEventDisplayText(claudia, latestResearchEvent(claudia), "zh")).toContain("观察事件");
  });

  it("adds factual editor notes for PINO and TEXEL without replacing the original thesis", async () => {
    const { researchEditorNote } = await import("@/lib/research-events");
    const pino = makeRecord({ call: { symbol: "PINO" } });
    expect(researchEditorNote(pino, "zh")).toContain("当时没有写明什么情况会推翻它");
    expect(pino.call.thesis).toBe("original thesis");

    const texel = makeRecord({ call: { symbol: "TEXEL" } });
    expect(researchEditorNote(texel, "zh")).toContain("无法判断团队所在地或项目是否涉及诈骗");
    expect(researchEditorNote(makeRecord(), "zh")).toBeNull();
  });
});
