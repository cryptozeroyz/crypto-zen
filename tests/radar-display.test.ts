import { describe, expect, it } from "vitest";
import { briefTitle, categoryLabel, formatHeatChange, formatSnapshotTime } from "@/lib/radar/display";
import type { LeaderboardRow } from "@/lib/radar/queries";

function row(overrides: Partial<LeaderboardRow> = {}): LeaderboardRow {
  return {
    slug: "internet-culture",
    name_en: "Internet Culture",
    name_zh: "互联网文化",
    category: "culture",
    heat: 80,
    lifecycle: "heating",
    tokenCount: 3,
    volume24h: 1_000_000,
    heatDelta24h: 4.2,
    rankDelta24h: 2,
    spark: [],
    tokenImages: [],
    ...overrides,
  };
}

describe("radar display copy", () => {
  it("formats heat changes as points with direction and explicit empty states", () => {
    expect(formatHeatChange(4.2, "zh")).toBe("24 小时上升 4.2 分");
    expect(formatHeatChange(-3.1, "zh")).toBe("24 小时下降 3.1 分");
    expect(formatHeatChange(0, "zh")).toBe("24 小时持平");
    expect(formatHeatChange(null, "zh")).toBe("24 小时变化 —");
    expect(formatHeatChange(4.2, "en")).toBe("24h up 4.2 pts");
  });

  it("uses UTC+8 and handles missing timestamps", () => {
    expect(formatSnapshotTime(1797480000, "zh")).toContain("UTC+8");
    expect(formatSnapshotTime(null, "zh")).toBe("—");
  });

  it("localizes categories and builds dynamic brief titles", () => {
    expect(categoryLabel("animal", "zh")).toBe("动物");
    expect(categoryLabel("infra", "zh")).toBe("基础设施");
    expect(categoryLabel("gaming", "en")).toBe("Gaming");
    expect(briefTitle("2026-12-17", row(), row({ name_zh: "社区接管", name_en: "Community Takeover" }), "zh")).toContain("互联网文化居首，社区接管升温");
    expect(briefTitle("2026-12-17", row(), row({ rankDelta24h: -1 }), "en")).toContain("cools");
  });
});
