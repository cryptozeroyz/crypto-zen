/**
 * V0.3 社交引擎 S1/S2 单元测试
 * 覆盖：匹配引擎（多叙事/排除词/CA/词边界/CJK）/ RSS 解析与 SSRF 防护 /
 *       作者脱敏哈希 / 端到端采集（mock 源 → 去重幂等 → 小时聚合）/ 保留期清理
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { createRadarDb } from "@/lib/radar/db";
import { seedNarrativesIfEmpty } from "@/lib/radar/seeds";
import { matchNarratives, containsTerm, extractAddresses, parseTerms } from "@/lib/radar/social/match";
import { isFeedUrlAllowed, parseRssItems, makeMockAdapter } from "@/lib/radar/social/adapters";
import { authorHash, ensureMatchRules, loadMatchRules, purgeSocial } from "@/lib/radar/social/store";
import { runSocialCollect } from "@/lib/radar/social";
import type { RawMention } from "@/lib/radar/social/types";

const NOW = 1_800_000_000;

const rules = [
  { narrativeId: 1, keywords: ["AI agent", "agentic"], aliases: ["ai16z"], excluded: ["real estate"], tokenAddresses: ["0xabc1234567890123456789012345678901234567"] },
  { narrativeId: 2, keywords: ["cat"], aliases: [], excluded: [], tokenAddresses: [] },
];

describe("matchNarratives", () => {
  it("英文词边界：cat 不命中 category", () => {
    expect(containsTerm("the category is hot", "cat")).toBe(false);
    expect(containsTerm("my cat coin", "cat")).toBe(true);
  });
  it("CJK 子串匹配", () => {
    expect(containsTerm("这个猫币起飞了", "猫币")).toBe(true);
  });
  it("一个文本命中多个叙事", () => {
    const hits = matchNarratives("New AI agent cat token", rules);
    expect(hits.map((h) => h.narrativeId).sort()).toEqual([1, 2]);
  });
  it("排除词一票否决", () => {
    expect(matchNarratives("AI agent for real estate", rules)).toHaveLength(0);
  });
  it("CA 精确命中（EVM 大小写不敏感）且标记 ca: 前缀", () => {
    const hits = matchNarratives("ape this 0xABC1234567890123456789012345678901234567 now", rules);
    expect(hits[0]).toMatchObject({ narrativeId: 1, via: "ca" });
    expect(hits[0].term.startsWith("ca:")).toBe(true);
  });
  it("extractAddresses 识别 Solana 与 EVM 地址", () => {
    const addrs = extractAddresses("0xabc1234567890123456789012345678901234567 and 2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM");
    expect(addrs).toHaveLength(2);
  });
  it("parseTerms 过滤过短/过长词条", () => {
    expect(parseTerms("ai, a, cat，狗币")).toEqual(["ai", "cat", "狗币"]);
  });
});

describe("RSS 解析与 SSRF 防护", () => {
  it("拒绝内网/保留地址", () => {
    expect(isFeedUrlAllowed("http://127.0.0.1/feed")).toBe(false);
    expect(isFeedUrlAllowed("http://192.168.1.1/rss")).toBe(false);
    expect(isFeedUrlAllowed("http://10.0.0.5/feed")).toBe(false);
    expect(isFeedUrlAllowed("file:///etc/passwd")).toBe(false);
    expect(isFeedUrlAllowed("https://blog.example.com/feed.xml")).toBe(true);
  });
  it("解析 RSS item 与 Atom entry", () => {
    const rss = `<?xml version="1.0"?><rss><channel>
      <item><title>AI Agents narrative grows</title><link>https://x.com/1</link><pubDate>Wed, 02 Dec 2026 08:00:00 GMT</pubDate></item>
    </channel></rss>`;
    const items = parseRssItems(rss);
    expect(items).toHaveLength(1);
    expect(items[0].title).toContain("AI Agents");
    const atom = `<feed><entry><title>Hello</title><link href="https://x.com/2"/><updated>2026-12-02T08:00:00Z</updated></entry></feed>`;
    expect(parseRssItems(atom)).toHaveLength(1);
  });
  it("带 DOCTYPE 的 XML 直接拒绝（XXE 防护）", () => {
    expect(parseRssItems(`<?xml?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><rss></rss>`)).toHaveLength(0);
  });
});

describe("authorHash 脱敏", () => {
  it("稳定但不可反推；跨天变化；无作者为 null", () => {
    const a1 = authorHash("telegram", "user123", "2026-12-03");
    const a2 = authorHash("telegram", "user123", "2026-12-03");
    const a3 = authorHash("telegram", "user123", "2026-12-04");
    expect(a1).toBe(a2);
    expect(a1).not.toBe(a3); // 日轮换盐：跨天不可关联
    expect(a1).not.toContain("user123");
    expect(authorHash("telegram", null, "2026-12-03")).toBeNull();
  });
});

describe("端到端采集（mock 源）", () => {
  afterEach(() => {
    delete process.env.SOCIAL_MOCK_ENABLED;
    delete process.env.SOCIAL_ENGINE_ENABLED;
    delete process.env.SOCIAL_HN_ENABLED;
    delete process.env.SOCIAL_RSS_ENABLED;
  });

  function setup() {
    /* 只跑 mock 源：真实适配器在测试里全部关掉（防联网超时） */
    process.env.SOCIAL_HN_ENABLED = "false";
    process.env.SOCIAL_RSS_ENABLED = "false";
    const db = createRadarDb(":memory:");
    seedNarrativesIfEmpty(db);
    /* 给 ai-agents 叙事配规则关键词 */
    db.prepare("UPDATE narratives SET keywords = 'AI agent, agentic' WHERE slug = 'ai-agents'").run();
    db.prepare("UPDATE narratives SET keywords = 'cat coin, catcoin' WHERE slug = 'cat-coins'").run();
    ensureMatchRules(db);
    return db;
  }

  const fixtures: RawMention[] = [
    { communityExternalId: "hn:global", externalId: "m1", authorRaw: "alice", text: "New AI agent framework launches", publishedAt: NOW - 600 },
    { communityExternalId: "hn:global", externalId: "m2", authorRaw: "bob", text: "cat coin season is back", publishedAt: NOW - 300 },
    { communityExternalId: "hn:global", externalId: "m3", authorRaw: "eve", text: "unrelated weather news", publishedAt: NOW - 100 },
  ];

  it("命中入库 + 未命中不入库 + 重复采集幂等", async () => {
    process.env.SOCIAL_MOCK_ENABLED = "true";
    const db = setup();
    const mock = makeMockAdapter(fixtures);
    const s1 = await runSocialCollect(db, [mock]);
    expect(s1.sources.mock.matched).toBe(2); // m1→ai-agents, m2→cat-coins
    const s2 = await runSocialCollect(db, [mock]);
    expect(s2.sources.mock.matched).toBe(0); // 幂等：重复 external_id 不再计入
    const n = (db.prepare("SELECT COUNT(*) n FROM social_mentions").get() as { n: number }).n;
    expect(n).toBe(2);
    /* 小时聚合 */
    const agg = db.prepare("SELECT SUM(mentions) m FROM social_metrics_hourly").get() as { m: number };
    expect(agg.m).toBe(2);
  });

  it("全局开关关闭 → 全部源跳过", async () => {
    process.env.SOCIAL_MOCK_ENABLED = "true";
    process.env.SOCIAL_ENGINE_ENABLED = "false";
    const db = setup();
    const s = await runSocialCollect(db, [makeMockAdapter(fixtures)]);
    expect(s.sources.mock).toBeUndefined();
  });

  it("规则自动种子：narratives.keywords 派生 social_match_rules", () => {
    const db = setup();
    const rules = loadMatchRules(db);
    const ai = rules.find((r) => r.keywords.includes("AI agent"));
    expect(ai).toBeDefined();
    expect(rules.length).toBeGreaterThanOrEqual(20);
  });
});

describe("purgeSocial 保留期", () => {
  it("14 天前片段删除并记 purge_log", () => {
    const db = createRadarDb(":memory:");
    seedNarrativesIfEmpty(db);
    db.prepare("INSERT INTO social_communities (platform, external_id, display_name) VALUES ('hackernews', 'hn:global', 'HN')").run();
    db.prepare(
      "INSERT INTO social_mentions (platform, community_id, narrative_id, external_id, matched_term, published_at, fetched_at) VALUES ('hackernews', 1, NULL, 'old', 'x', ?, ?)"
    ).run(NOW - 20 * 86400, NOW - 20 * 86400);
    const r = purgeSocial(db, NOW);
    expect(r.mentions).toBe(1);
    expect((db.prepare("SELECT COUNT(*) n FROM social_purge_log").get() as { n: number }).n).toBe(1);
  });
});

/* ---------------- S3：Social Score 状态机 / 异常过滤 / 候选 ---------------- */

describe("computeSocialScores 状态机", () => {
  function seedSocial(db: ReturnType<typeof createRadarDb>, mentions7d: number, hoursAgo: number) {
    seedNarrativesIfEmpty(db);
    const nid = (db.prepare("SELECT id FROM narratives WHERE slug = 'ai-agents'").get() as { id: number }).id;
    db.prepare("INSERT INTO social_communities (platform, external_id, display_name) VALUES ('hackernews', 'hn:global', 'HN')").run();
    const firstTs = NOW - hoursAgo * 3600;
    db.prepare(
      "INSERT INTO social_mentions (platform, community_id, narrative_id, external_id, author_hash, matched_term, published_at, fetched_at) VALUES ('hackernews', 1, ?, 'seed1', 'h1', 'AI agent', ?, ?)"
    ).run(nid, firstTs, firstTs);
    /* 小时聚合：mentions7d 次分布在最近 24h */
    db.prepare(
      "INSERT INTO social_metrics_hourly (narrative_id, platform, hour_ts, mentions, unique_authors, communities) VALUES (?, 'hackernews', ?, ?, ?, 1)"
    ).run(nid, NOW - (NOW % 3600), mentions7d, Math.min(mentions7d, 10));
    /* 平台健康记录 */
    db.prepare("INSERT INTO ingest_log (source, items, ok) VALUES ('social-hackernews', 10, 1)").run();
    return nid;
  }

  it("7d 提及 <20 → collecting 且 score 为 NULL（N/A 不用 0 冒充）", async () => {
    const { computeSocialScores } = await import("@/lib/radar/social/score");
    const db = createRadarDb(":memory:");
    seedSocial(db, 5, 72);
    const r = computeSocialScores(db, NOW);
    expect(r.collecting).toBeGreaterThanOrEqual(1);
    const row = db.prepare("SELECT score, state FROM social_score_snapshots WHERE narrative_id = (SELECT id FROM narratives WHERE slug='ai-agents') ORDER BY ts DESC LIMIT 1").get() as any;
    expect(row.state).toBe("collecting");
    expect(row.score).toBeNull();
  });

  it("历史 <48h → collecting", async () => {
    const { computeSocialScores } = await import("@/lib/radar/social/score");
    const db = createRadarDb(":memory:");
    seedSocial(db, 50, 10); // 首个提及仅 10 小时前
    const r = computeSocialScores(db, NOW);
    expect(r.collecting).toBeGreaterThanOrEqual(1);
  });

  it("样本充足 → ok 且 0-100 分 + factors 带 algo 版本；30 分钟对齐幂等", async () => {
    const { computeSocialScores } = await import("@/lib/radar/social/score");
    const db = createRadarDb(":memory:");
    const nid = seedSocial(db, 80, 96);
    const r1 = computeSocialScores(db, NOW);
    expect(r1.ok).toBe(1);
    const row = db.prepare("SELECT score, state, factors_json FROM social_score_snapshots WHERE narrative_id = ? ORDER BY ts DESC LIMIT 1").get(nid) as any;
    expect(row.state).toBe("ok");
    expect(row.score).toBeGreaterThanOrEqual(0);
    expect(row.score).toBeLessThanOrEqual(100);
    expect(JSON.parse(row.factors_json).algo).toBe("social-v0.1");
    computeSocialScores(db, NOW + 60); // 同一 30 分钟窗口
    const cnt = (db.prepare("SELECT COUNT(*) n FROM social_score_snapshots WHERE narrative_id = ?").get(nid) as any).n;
    expect(cnt).toBe(1); // INSERT OR REPLACE 幂等
  });

  it("全部源故障 → n/a", async () => {
    const { computeSocialScores } = await import("@/lib/radar/social/score");
    const db = createRadarDb(":memory:");
    seedSocial(db, 80, 96);
    db.prepare("UPDATE ingest_log SET ok = 0 WHERE source = 'social-hackernews'").run();
    const r = computeSocialScores(db, NOW);
    expect(r.na).toBeGreaterThanOrEqual(1);
    const row = db.prepare("SELECT score, state FROM social_score_snapshots ORDER BY ts DESC LIMIT 1").get() as any;
    expect(row.score).toBeNull();
  });
});

describe("S3：刷屏抑制（同作者同社区同叙事 1 小时 ≤3）", () => {
  afterEach(() => {
    delete process.env.SOCIAL_MOCK_ENABLED;
    delete process.env.SOCIAL_HN_ENABLED;
    delete process.env.SOCIAL_RSS_ENABLED;
  });

  it("同作者 5 条只计 3 条", async () => {
    process.env.SOCIAL_MOCK_ENABLED = "true";
    process.env.SOCIAL_HN_ENABLED = "false";
    process.env.SOCIAL_RSS_ENABLED = "false";
    const db = createRadarDb(":memory:");
    seedNarrativesIfEmpty(db);
    db.prepare("UPDATE narratives SET keywords = 'AI agent' WHERE slug = 'ai-agents'").run();
    ensureMatchRules(db);
    const fixtures: RawMention[] = Array.from({ length: 5 }, (_, i) => ({
      communityExternalId: "hn:global",
      externalId: `spam-${i}`,
      authorRaw: "spammer",
      text: "AI agent to the moon",
      publishedAt: NOW - i * 10,
    }));
    const s = await runSocialCollect(db, [makeMockAdapter(fixtures)]);
    expect(s.sources.mock.matched).toBe(3);
  });
});

describe("S3：Emerging CA 候选", () => {
  it("未匹配消息中的 CA 进入候选；跨平台累计达标后 status=watching", async () => {
    const { bumpCandidateSource, refreshCandidates } = await import("@/lib/radar/social/emerging");
    const db = createRadarDb(":memory:");
    const CA = "0xfeed1234567890123456789012345678901234";
    /* 首次出现于 2 小时前（满足候选年龄 ≥1h 的达标条件） */
    for (let i = 0; i < 16; i++) bumpCandidateSource(db, CA, "bluesky", NOW - 7200 + i);
    for (let i = 0; i < 15; i++) bumpCandidateSource(db, CA, "hackernews", NOW - 3600 + i);
    const r = refreshCandidates(db, NOW);
    expect(r.qualified).toBe(1);
    const row = db.prepare("SELECT status, sources_json FROM emerging_candidates WHERE term = ?").get(CA) as any;
    expect(row.status).toBe("watching");
    const src = JSON.parse(row.sources_json);
    expect(src.bluesky).toBe(16);
    expect(src.hackernews).toBe(15);
  });
  it("单平台不达标（需 ≥2 平台）", async () => {
    const { bumpCandidateSource, refreshCandidates } = await import("@/lib/radar/social/emerging");
    const db = createRadarDb(":memory:");
    const CA = "0xsolo12345678901234567890123456789012345";
    for (let i = 0; i < 50; i++) bumpCandidateSource(db, CA, "bluesky", NOW);
    const r = refreshCandidates(db, NOW);
    expect(r.qualified).toBe(0);
  });
});
