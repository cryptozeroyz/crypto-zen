/**
 * radar 阶段 4（AI 内容 + 推送）单元测试
 * 覆盖：荐股护栏 / facts 构建 / 摘要与简报的生成与幂等 / 推送编排（含延迟说明路径）
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { createRadarDb } from "@/lib/radar/db";
import { seedNarrativesIfEmpty } from "@/lib/radar/seeds";
import {
  containsAdvice,
  buildSummaryFacts,
  buildBriefFacts,
  generateNarrativeSummary,
  generateDailyBrief,
} from "@/lib/radar/content";

/* mock 统一 AI 客户端（不发起真实请求） */
const { chatMock, pushMock, alertMock } = vi.hoisted(() => ({
  chatMock: vi.fn(),
  pushMock: vi.fn(async (..._args: unknown[]) => true),
  alertMock: vi.fn(async (..._args: unknown[]) => true),
}));
vi.mock("@/lib/ai", () => ({
  chatCompletion: chatMock,
  aiConfigured: () => true,
  aiModel: () => "test-model",
}));

/* mock TG 推送（记录调用，不发消息） */
vi.mock("@/lib/radar/tg", () => ({
  pushToChannel: pushMock,
  sendAdminAlert: alertMock,
}));

import { pushDailyBrief } from "@/lib/radar/push";

const NOW = 1_800_000_000;

function seedDb() {
  const db = createRadarDb(":memory:");
  seedNarrativesIfEmpty(db);
  const nid = (db.prepare("SELECT id FROM narratives WHERE slug = 'ai-agents'").get() as { id: number }).id;
  db.prepare("INSERT INTO tokens (chain, address, symbol, name) VALUES ('solana', 'CA1', 'AGX', 'Agent X')").run();
  db.prepare("INSERT INTO narrative_tokens (narrative_id, token_id, relevance, source, reviewed) VALUES (?, 1, 0.9, 'ai', 1)").run(nid);
  db.prepare(
    "INSERT INTO token_snapshots (token_id, ts, price_usd, mcap, volume_24h, liquidity, change_24h) VALUES (1, ?, 0.5, 5000000, 800000, 300000, 12)"
  ).run(NOW);
  db.prepare(
    `INSERT INTO narrative_heat_snapshots (narrative_id, ts, heat, lifecycle, volume_24h, mcap_sum, liquidity_sum, token_count, boost_count, factors_json)
     VALUES (?, ?, 66.6, 'heating', 800000, 5000000, 300000, 1, 0, '{}')`
  ).run(nid, NOW);
  return db;
}

afterEach(() => {
  chatMock.mockReset();
  pushMock.mockClear();
  alertMock.mockClear();
});

/* ---------------- 荐股护栏 ---------------- */

describe("containsAdvice", () => {
  it("命中买卖建议", () => {
    expect(containsAdvice("You should buy $PEPE now")).toBe(true);
    expect(containsAdvice("time to load up on this token")).toBe(true);
    expect(containsAdvice("建议买入并加仓")).toBe(true);
    expect(containsAdvice("这个币必涨，梭哈")).toBe(true);
  });
  it("正常数据陈述不误伤", () => {
    expect(containsAdvice("The narrative's heat rose to 66.6 with $800K volume.")).toBe(false);
    expect(containsAdvice("热度升至 66.6，24h 成交量 80 万美元，代币数 1 个。")).toBe(false);
    expect(containsAdvice("Buyers dominated trading volume today")).toBe(false); // buyers 不命中 buy+代币 模式
  });
});

/* ---------------- facts 构建 ---------------- */

describe("build facts", () => {
  it("summary facts 含热度与头部代币", () => {
    const db = seedDb();
    const f = buildSummaryFacts(db, "ai-agents")!;
    expect(f.heat).toBe(66.6);
    expect(f.lifecycle).toBe("heating");
    expect(f.topTokens[0]).toMatchObject({ symbol: "AGX", change24h: 12 });
  });
  it("brief facts 含榜单/事件/代币三段", () => {
    const db = seedDb();
    const f = buildBriefFacts(db, NOW);
    expect(f.topNarratives[0]).toMatchObject({ name_en: "AI Agents", heat: 66.6 });
    expect(f.topTokens[0].symbol).toBe("AGX");
    expect(Array.isArray(f.lifecycleEvents)).toBe(true);
  });
  it("不存在的叙事返回 null", () => {
    const db = seedDb();
    expect(buildSummaryFacts(db, "no-such")).toBeNull();
  });
});

/* ---------------- 生成与幂等 ---------------- */

describe("generateNarrativeSummary", () => {
  it("写入中英两条，含 facts 与数据截止时间", async () => {
    chatMock.mockResolvedValue({ content: "Heat is 66.6, stage heating.", model: "m", usage: { total_tokens: 100 } });
    const db = seedDb();
    const r = await generateNarrativeSummary(db, "ai-agents");
    expect(r!.tokens).toBe(200);
    const rows = db.prepare("SELECT lang, content, model, data_asof FROM ai_contents WHERE kind='summary' ORDER BY lang").all() as any[];
    expect(rows).toHaveLength(2);
    expect(rows[0].lang).toBe("en");
    expect(rows[0].data_asof).toContain("UTC+8");
  });

  it("AI 输出含荐股语句 → 加严重试；再命中 → 抛错不写库", async () => {
    chatMock
      .mockResolvedValueOnce({ content: "You should buy $AGX now", model: "m", usage: {} })
      .mockResolvedValueOnce({ content: "You should buy $AGX now", model: "m", usage: {} });
    const db = seedDb();
    await expect(generateNarrativeSummary(db, "ai-agents")).rejects.toThrow("拦截");
    expect((db.prepare("SELECT COUNT(*) n FROM ai_contents").get() as any).n).toBe(0);
  });
});

describe("generateDailyBrief", () => {
  it("同日期重复生成替换旧版本（幂等）", async () => {
    chatMock.mockResolvedValue({ content: "Today heat leaders...", model: "m", usage: { total_tokens: 50 } });
    const db = seedDb();
    const r1 = await generateDailyBrief(db, NOW);
    await generateDailyBrief(db, NOW);
    const rows = db.prepare("SELECT lang, COUNT(*) n FROM ai_contents WHERE kind='brief' AND brief_date = ? GROUP BY lang").all(r1.date) as any[];
    expect(rows.every((x) => x.n === 1)).toBe(true);
    expect(rows).toHaveLength(2);
  });
});

/* ---------------- 推送编排 ---------------- */

describe("pushDailyBrief", () => {
  it("当日简报存在 → 中英各推一条，带详情页链接", async () => {
    chatMock.mockResolvedValue({ content: "简报正文 Brief body", model: "m", usage: {} });
    const db = seedDb();
    const { date } = await generateDailyBrief(db, Math.floor(Date.now() / 1000));
    pushMock.mockClear();
    const r = await pushDailyBrief(db);
    expect(r.pushed).toBe(true);
    expect(pushMock).toHaveBeenCalledTimes(2);
    const texts = pushMock.mock.calls.map((c) => String((c as unknown[])[1]));
    expect(texts.some((t) => t.includes(`/radar/briefs/${date}`))).toBe(true);
  });

  it("简报缺失 → 发延迟说明 + 告警管理员，不沉默", async () => {
    const db = createRadarDb(":memory:");
    const r = await pushDailyBrief(db);
    expect(r.pushed).toBe(false);
    expect(r.delayed).toBe(true);
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(String((pushMock.mock.calls[0] as unknown[])[1])).toContain("delayed");
    expect(alertMock).toHaveBeenCalledTimes(1);
  });

  it("超长内容截断到 Telegram 上限内", async () => {
    chatMock.mockResolvedValue({ content: "长".repeat(9000), model: "m", usage: {} });
    const db = seedDb();
    await generateDailyBrief(db, Math.floor(Date.now() / 1000));
    pushMock.mockClear();
    await pushDailyBrief(db);
    for (const c of pushMock.mock.calls) {
      expect(String((c as unknown[])[1]).length).toBeLessThanOrEqual(4000);
    }
  });
});
