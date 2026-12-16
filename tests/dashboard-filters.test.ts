import { describe, expect, it } from "vitest";
import type { Call, CallRecord, Outcome } from "@/lib/calls";
import {
  applyDashboardFilters,
  dashboardSearch,
  DEFAULT_DASHBOARD_FILTERS,
  mergeDashboardFilters,
  parseDashboardFilters,
  type DashboardFilters,
} from "@/lib/dashboard-filters";

function record(id: string, overrides: Partial<Call> = {}, outcome: Outcome | null = null): CallRecord {
  return {
    call: {
      id,
      chain: "solana",
      tokenName: id,
      symbol: id.toUpperCase(),
      contractAddress: "9hjBLBrc7WZW2H8UQvBAvG5WiTZotXUv2Bdcn4f4pump",
      calledAt: "2026-12-01T10:00",
      stance: "watch",
      priceAtCall: 0.01,
      mcapAtCall: 1_000_000,
      narrative: "n",
      thesis: "t",
      catalysts: [],
      risks: [],
      narrativeType: "ai",
      horizon: "weeks",
      invalidation: "i",
      disclosure: { position: "none", sponsored: false, referral: false },
      relatedReports: [],
      tags: [],
      isHistorical: false,
      priceSource: "auto",
      ...overrides,
    },
    updates: [],
    outcome,
  };
}

function closed(verdict: Outcome["verdict"]): Outcome {
  return {
    callId: "x",
    closedAt: "2026-12-02T10:00",
    verdict,
    priceAtClose: 0.01,
    mcapAtClose: 1_000_000,
    maxMcapAfterCall: 1_000_000,
    minMcapAfterCall: 1_000_000,
    returnAtClose: 0,
    maxDrawdown: 0,
    invalidationTriggered: false,
    lessons: "l",
    priceSource: "auto",
  };
}

describe("dashboard URL filters", () => {
  it("uses verdict to enter closed status and preserves combinable filters", () => {
    const filters = parseDashboardFilters(new URLSearchParams("verdict=wrong,partly&chain=solana,bsc&page=2"));
    expect(filters.status).toBe("closed");
    expect(filters.verdict).toEqual(["wrong", "partly"]);
    expect(filters.chain).toEqual(["solana", "bsc"]);
    expect(filters.page).toBe(2);
    expect(dashboardSearch(filters)).toBe("?status=closed&verdict=wrong%2Cpartly&chain=solana%2Cbsc&page=2");
  });

  it("clears verdict for open status and rejects unknown enums and invalid pages", () => {
    const filters = parseDashboardFilters(new URLSearchParams("status=open&verdict=wrong&stance=unknown&page=-3"));
    expect(filters.verdict).toEqual([]);
    expect(filters.stance).toEqual([]);
    expect(filters.page).toBe(1);
  });

  it("omits defaults from the URL", () => {
    expect(dashboardSearch(DEFAULT_DASHBOARD_FILTERS)).toBe("");
  });

  it("uses intersection across dimensions and union within one dimension", () => {
    const solanaWrong = record("a", { chain: "solana", narrativeType: "ai" }, closed("wrong"));
    const solanaCorrect = record("b", { chain: "solana", narrativeType: "ai" }, closed("correct"));
    const bscWrong = record("c", { chain: "bsc", narrativeType: "ai" }, closed("wrong"));
    const otherNarrative = record("d", { chain: "solana", narrativeType: "ip" }, closed("wrong"));
    const filters: DashboardFilters = {
      ...DEFAULT_DASHBOARD_FILTERS,
      status: "closed",
      verdict: ["wrong", "correct"],
      chain: ["solana", "bsc"],
      narrative: ["ai"],
    };
    expect(applyDashboardFilters([solanaWrong, solanaCorrect, bscWrong, otherNarrative], filters).map((item) => item.call.id)).toEqual(["a", "b", "c"]);
  });

  it("respects an explicit status when a full mobile draft contains an empty verdict array", () => {
    const merged = mergeDashboardFilters(DEFAULT_DASHBOARD_FILTERS, {
      ...DEFAULT_DASHBOARD_FILTERS,
      status: "closed",
      verdict: [],
      page: 1,
    });
    expect(merged.status).toBe("closed");
    expect(dashboardSearch(merged)).toBe("?status=closed");
  });

  it("infers closed only for a verdict-only patch and clears verdict for open status", () => {
    expect(mergeDashboardFilters(DEFAULT_DASHBOARD_FILTERS, { verdict: ["wrong"] }).status).toBe("closed");
    const open = mergeDashboardFilters({ ...DEFAULT_DASHBOARD_FILTERS, status: "closed", verdict: ["wrong"] }, { status: "open" });
    expect(open.status).toBe("open");
    expect(open.verdict).toEqual([]);
  });

  it("keeps historical records visible by default and supports explicit history filters", () => {
    const current = record("current");
    const historical = record("historical", { isHistorical: true });
    expect(applyDashboardFilters([current, historical], DEFAULT_DASHBOARD_FILTERS)).toHaveLength(2);
    expect(applyDashboardFilters([current, historical], { ...DEFAULT_DASHBOARD_FILTERS, history: "exclude" }).map((item) => item.call.id)).toEqual(["current"]);
    expect(applyDashboardFilters([current, historical], { ...DEFAULT_DASHBOARD_FILTERS, history: "only" }).map((item) => item.call.id)).toEqual(["historical"]);
  });
});
