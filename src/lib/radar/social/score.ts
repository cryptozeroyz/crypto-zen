/**
 * social/score.ts —— Social Attention Score（social-v0.1 · SOCIAL_SCORING.md 的实现）
 * 五因子（增长30/独立参与25/有效提及20/跨社区广度15/持续性10）× 平台独立归一 × 覆盖权重。
 * 状态机：collecting（历史<48h 或 7d 提及<20）/ n/a（无规则或全源故障）/ ok。
 * 铁律：缺失 = N/A（score NULL），绝不用 0 冒充。
 */

import type Database from "better-sqlite3";

export const SOCIAL_ALGO_VERSION = "social-v0.1";

const W = { growth: 0.3, authors: 0.25, mentions: 0.2, breadth: 0.15, persistence: 0.1 } as const;
/** 全局搜索型源（无"社区"概念）健康时覆盖率按 1 计 */
const GLOBAL_SEARCH_PLATFORMS = new Set(["hackernews", "bluesky"]);
const COLLECTING_MIN_HISTORY_SEC = 48 * 3600;
const COLLECTING_MIN_MENTIONS_7D = 20;

interface PlatformMetrics {
  platform: string;
  mentions24h: number;
  mentions7d: number;
  prev24h: number;
  authors24h: number;
  communities24h: number;
  persistence: number; // 7 天内有命中的小时占比 0~1
}

export interface SocialScoreResult {
  narratives: number;
  ok: number;
  collecting: number;
  na: number;
}

function makeNorm(values: number[]): (v: number) => number {
  if (values.length === 0) return () => 0;
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return (v) => (v > 0 ? 1 : 0);
  return (v) => (v - min) / (max - min);
}

export function computeSocialScores(db: Database.Database, now: number): SocialScoreResult {
  const narratives = db
    .prepare("SELECT id FROM narratives WHERE status = 'active' AND is_simulated = 0")
    .all() as { id: number }[];
  if (narratives.length === 0) return { narratives: 0, ok: 0, collecting: 0, na: 0 };

  /* 各平台健康度（最近一轮 social-<p> 日志）与覆盖社区数 */
  const platformHealth = new Map<string, boolean>();
  for (const r of db
    .prepare(
      "SELECT source, ok FROM ingest_log WHERE source LIKE 'social-%' AND source != 'social-purge' ORDER BY id DESC LIMIT 30"
    )
    .all() as { source: string; ok: number }[]) {
    const p = r.source.replace("social-", "");
    if (!platformHealth.has(p)) platformHealth.set(p, r.ok === 1);
  }
  const communityCount = new Map<string, number>();
  for (const r of db
    .prepare("SELECT platform, COUNT(*) n FROM social_communities WHERE enabled = 1 GROUP BY platform")
    .all() as { platform: string; n: number }[]) {
    communityCount.set(r.platform, r.n);
  }

  /* 每叙事 × 每平台 窗口指标（小时聚合表） */
  const rows = db
    .prepare(
      `SELECT narrative_id, platform,
              SUM(CASE WHEN hour_ts >= ? THEN mentions END) AS m24,
              SUM(CASE WHEN hour_ts >= ? THEN mentions END) AS m7d,
              SUM(CASE WHEN hour_ts >= ? AND hour_ts < ? THEN mentions END) AS prev24,
              SUM(CASE WHEN hour_ts >= ? THEN unique_authors END) AS a24,
              COUNT(DISTINCT CASE WHEN hour_ts >= ? AND mentions > 0 THEN hour_ts END) AS active_hours
       FROM social_metrics_hourly
       WHERE hour_ts >= ?
       GROUP BY narrative_id, platform`
    )
    .all(now - 86400, now - 7 * 86400, now - 2 * 86400, now - 86400, now - 86400, now - 7 * 86400, now - 7 * 86400) as Array<{
    narrative_id: number; platform: string; m24: number | null; m7d: number | null;
    prev24: number | null; a24: number | null; active_hours: number;
  }>;

  /* 24h 独立社区数（从 mention 明细取，作者哈希当日有效故 authors 也从明细校准） */
  const breadthRows = db
    .prepare(
      `SELECT narrative_id, platform, COUNT(DISTINCT community_id) AS comms, COUNT(DISTINCT author_hash) AS authors
       FROM social_mentions WHERE published_at >= ? AND narrative_id IS NOT NULL
       GROUP BY narrative_id, platform`
    )
    .all(now - 86400) as Array<{ narrative_id: number; platform: string; comms: number; authors: number }>;
  const breadthMap = new Map<string, { comms: number; authors: number }>();
  for (const b of breadthRows) breadthMap.set(`${b.narrative_id}:${b.platform}`, { comms: b.comms, authors: b.authors });

  /* 首个提及时间（collecting 判定） */
  const firstSeen = new Map<number, number>();
  for (const r of db
    .prepare("SELECT narrative_id, MIN(published_at) f FROM social_mentions WHERE narrative_id IS NOT NULL GROUP BY narrative_id")
    .all() as { narrative_id: number; f: number }[]) {
    firstSeen.set(r.narrative_id, r.f);
  }

  /* 组织成 narrative → platform → metrics */
  const byNarrative = new Map<number, Map<string, PlatformMetrics>>();
  for (const r of rows) {
    const b = breadthMap.get(`${r.narrative_id}:${r.platform}`);
    const pm: PlatformMetrics = {
      platform: r.platform,
      mentions24h: r.m24 ?? 0,
      mentions7d: r.m7d ?? 0,
      prev24h: r.prev24 ?? 0,
      authors24h: b?.authors ?? r.a24 ?? 0,
      communities24h: b?.comms ?? 0,
      persistence: Math.min(1, r.active_hours / 168),
    };
    const m = byNarrative.get(r.narrative_id) ?? new Map<string, PlatformMetrics>();
    m.set(r.platform, pm);
    byNarrative.set(r.narrative_id, m);
  }

  /* 每平台横截面归一函数（增长/作者/提及/广度） */
  const platforms = [...platformHealth.keys()].filter((p) => !p.startsWith("purge"));
  const normFns = new Map<string, {
    growth: (v: number) => number; authors: (v: number) => number;
    mentions: (v: number) => number; breadth: (v: number) => number;
  }>();
  for (const p of platforms) {
    const pms = [...byNarrative.values()].map((m) => m.get(p)).filter((x): x is PlatformMetrics => Boolean(x));
    normFns.set(p, {
      growth: makeNorm(pms.map((x) => Math.max(-1, Math.min(5, x.prev24h > 0 ? (x.mentions24h - x.prev24h) / x.prev24h : x.mentions24h > 0 ? 1 : 0)))),
      authors: makeNorm(pms.map((x) => Math.log10(x.authors24h + 1))),
      mentions: makeNorm(pms.map((x) => Math.log10(x.mentions24h + 1))),
      breadth: makeNorm(pms.map((x) => x.communities24h)),
    });
  }

  const insert = db.prepare(
    `INSERT OR REPLACE INTO social_score_snapshots (narrative_id, ts, score, state, factors_json)
     VALUES (?, ?, ?, ?, ?)`
  );

  const result: SocialScoreResult = { narratives: narratives.length, ok: 0, collecting: 0, na: 0 };
  const ts = now - (now % 1800); // 30 分钟对齐，幂等

  db.transaction(() => {
    for (const n of narratives) {
      const pms = byNarrative.get(n.id);
      const total7d = pms ? [...pms.values()].reduce((a, x) => a + x.mentions7d, 0) : 0;
      const first = firstSeen.get(n.id);

      /* 状态机 */
      const anyHealthy = platforms.some((p) => platformHealth.get(p));
      if (!anyHealthy) {
        insert.run(n.id, ts, null, "n/a", JSON.stringify({ algo: SOCIAL_ALGO_VERSION, reason: "all sources unhealthy" }));
        result.na++;
        continue;
      }
      if (!first || now - first < COLLECTING_MIN_HISTORY_SEC || total7d < COLLECTING_MIN_MENTIONS_7D) {
        insert.run(
          n.id, ts, null, "collecting",
          JSON.stringify({ algo: SOCIAL_ALGO_VERSION, mentions7d: total7d, firstSeen: first ?? null })
        );
        result.collecting++;
        continue;
      }

      /* 平台分 × 覆盖权重 */
      let wSum = 0;
      let acc = 0;
      const perPlatform: Record<string, unknown> = {};
      for (const [p, pm] of pms ?? []) {
        const healthy = platformHealth.get(p) ?? false;
        if (!healthy) {
          perPlatform[p] = { healthy: false };
          continue; // 故障平台从分母剔除（不是记 0）
        }
        const coverage = GLOBAL_SEARCH_PLATFORMS.has(p)
          ? 1
          : Math.min(1, Math.max(1, communityCount.get(p) ?? 1) / 3);
        const fns = normFns.get(p)!;
        const growthRaw = pm.prev24h > 0 ? (pm.mentions24h - pm.prev24h) / pm.prev24h : pm.mentions24h > 0 ? 1 : 0;
        const growth = Math.max(-1, Math.min(5, growthRaw));
        const platformScore =
          W.growth * fns.growth(growth) +
          W.authors * fns.authors(Math.log10(pm.authors24h + 1)) +
          W.mentions * fns.mentions(Math.log10(pm.mentions24h + 1)) +
          W.breadth * fns.breadth(pm.communities24h) +
          W.persistence * pm.persistence;
        acc += coverage * platformScore;
        wSum += coverage;
        perPlatform[p] = {
          healthy: true, coverage: Math.round(coverage * 100) / 100,
          mentions24h: pm.mentions24h, authors24h: pm.authors24h, communities24h: pm.communities24h,
          growth: Math.round(growth * 100) / 100, persistence: Math.round(pm.persistence * 100) / 100,
          platformScore: Math.round(platformScore * 1000) / 1000,
        };
      }
      if (wSum === 0) {
        insert.run(n.id, ts, null, "n/a", JSON.stringify({ algo: SOCIAL_ALGO_VERSION, reason: "no healthy platform covers" }));
        result.na++;
        continue;
      }
      const score = Math.round(((acc / wSum) * 100) * 10) / 10;
      insert.run(
        n.id, ts, score, "ok",
        JSON.stringify({ algo: SOCIAL_ALGO_VERSION, score, platforms: perPlatform, mentions7d: total7d })
      );
      result.ok++;
    }
  })();

  return result;
}
