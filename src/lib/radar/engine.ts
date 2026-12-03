/**
 * engine.ts —— 叙事热度计算管线（DB 读写侧；公式本体在 heat.ts 纯函数）
 * 每轮采集后执行：
 *   1. 聚合各叙事下「已确认」代币的最新快照 → NarrativeMetrics
 *   2. computeHeatScores 横截面打分
 *   3. classifyLifecycle 判定阶段；阶段迁移写 lifecycle_events（推送在阶段 4 消费）
 *   4. 热度快照落库（factors_json 存各因子分量，页面可解释「分数为什么是这个数」）
 * 另含 token_daily 日线聚合（清理过期 15 分钟快照前调用）。
 */

import type Database from "better-sqlite3";
import {
  computeHeatScores,
  classifyLifecycle,
  type HeatPoint,
  type Lifecycle,
  type NarrativeMetrics,
} from "./heat";

/** 快照新鲜度窗口：超过 1 小时没更新的代币不参与热度（防止陈旧数据挂尸） */
const FRESH_SEC = 3600;

/** 逐币最新快照行（P2-4：集中度/可信度需要逐币分布，不再用 SQL 直接 SUM） */
interface TokenStatRow {
  narrative_id: number;
  token_id: number;
  volume_24h: number | null;
  mcap: number | null;
  liquidity: number | null;
  change_24h: number | null;
  boosts: number;
  source: string | null; // 历史行 NULL 视为 dex
}

export const ALGO_VERSION = "v1.0";

export interface HeatRunStats {
  narratives: number;
  events: number;
}

export function computeAndStoreHeat(db: Database.Database, now: number): HeatRunStats {
  const narratives = db
    .prepare(
      "SELECT id, created_at FROM narratives WHERE status = 'active' AND is_simulated = 0"
    )
    .all() as { id: number; created_at: string }[];
  if (!narratives.length) return { narratives: 0, events: 0 };

  const rows = db
    .prepare(
      `SELECT nt.narrative_id, t.id AS token_id,
              s.volume_24h, s.mcap, s.liquidity, s.change_24h, s.boosts, s.source
       FROM narrative_tokens nt
       JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0
       JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) latest
         ON latest.token_id = t.id
       JOIN token_snapshots s ON s.token_id = t.id AND s.ts = latest.mts
       WHERE nt.reviewed = 1 AND nt.removed_at IS NULL AND s.ts >= ?
         AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')`
    )
    .all(now - FRESH_SEC) as TokenStatRow[];
  const rowsByNarrative = new Map<number, TokenStatRow[]>();
  for (const r of rows) {
    const list = rowsByNarrative.get(r.narrative_id) ?? [];
    list.push(r);
    rowsByNarrative.set(r.narrative_id, list);
  }

  /* 逐叙事聚合（与旧 SQL 口径一致）+ 可信度与集中度指标 */
  const extras = new Map<number, { concentration: { top1: number; top3: number }; credibility: { dexShare: number; nullVolShare: number; scored: number } }>();
  const metrics: NarrativeMetrics[] = narratives.map((n) => {
    const list = rowsByNarrative.get(n.id) ?? [];
    const uniq = new Map(list.map((r) => [r.token_id, r])); // 多映射防重（同叙事内理论唯一，防御性）
    const tokens = [...uniq.values()];
    const volume24h = tokens.reduce((a, r) => a + (r.volume_24h ?? 0), 0);
    const mcapSum = tokens.reduce((a, r) => a + (r.mcap ?? 0), 0);
    const liquiditySum = tokens.reduce((a, r) => a + (r.liquidity ?? 0), 0);
    const boostCount = tokens.reduce((a, r) => a + (r.boosts ?? 0), 0);
    const changeNum = tokens.reduce((a, r) => a + (r.change_24h !== null && r.mcap !== null ? r.change_24h * r.mcap : 0), 0);
    const changeDen = tokens.reduce((a, r) => a + (r.change_24h !== null ? (r.mcap ?? 0) : 0), 0);

    /* 成交量集中度：Top1 / Top3 占比（0 量时为 0） */
    const vols = tokens.map((r) => r.volume_24h ?? 0).sort((a, b) => b - a);
    const top1 = volume24h > 0 ? (vols[0] ?? 0) / volume24h : 0;
    const top3 = volume24h > 0 ? vols.slice(0, 3).reduce((a, b) => a + b, 0) / volume24h : 0;
    /* 可信度：直接行情源（dex，含历史 NULL）占比 + 成交量空值率 */
    const dexShare = tokens.length ? tokens.filter((r) => r.source === null || r.source === "dex").length / tokens.length : 0;
    const nullVolShare = tokens.length ? tokens.filter((r) => r.volume_24h === null).length / tokens.length : 0;
    extras.set(n.id, {
      concentration: { top1: Math.round(top1 * 1000) / 1000, top3: Math.round(top3 * 1000) / 1000 },
      credibility: { dexShare: Math.round(dexShare * 1000) / 1000, nullVolShare: Math.round(nullVolShare * 1000) / 1000, scored: tokens.length },
    });

    return {
      narrativeId: n.id,
      volume24h,
      mcapSum,
      liquiditySum,
      tokenCount: tokens.length,
      boostCount,
      changeWeighted: changeDen ? changeNum / changeDen : 0,
    };
  });

  const scores = computeHeatScores(metrics);

  const lastStmt = db.prepare(
    "SELECT ts, heat, lifecycle FROM narrative_heat_snapshots WHERE narrative_id = ? ORDER BY ts DESC LIMIT 1"
  );
  const historyStmt = db.prepare(
    "SELECT ts, heat FROM narrative_heat_snapshots WHERE narrative_id = ? AND ts >= ? ORDER BY ts ASC"
  );
  const insertStmt = db.prepare(
    `INSERT OR REPLACE INTO narrative_heat_snapshots
     (narrative_id, ts, heat, lifecycle, volume_24h, mcap_sum, liquidity_sum, token_count, boost_count, factors_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const eventStmt = db.prepare(
    "INSERT INTO lifecycle_events (narrative_id, from_state, to_state, ts) VALUES (?, ?, ?, ?)"
  );

  let events = 0;
  db.transaction(() => {
    for (const n of narratives) {
      const m = metrics.find((x) => x.narrativeId === n.id)!;
      const score = scores.get(n.id)!;
      const createdAt = Math.floor(new Date(n.created_at + "Z").getTime() / 1000);
      const history = historyStmt.all(n.id, now - 7 * 86400) as HeatPoint[];
      const points: HeatPoint[] = [...history, { ts: now, heat: score.heat }];
      const lifecycle = classifyLifecycle(points, now, createdAt);

      const prev = lastStmt.get(n.id) as { lifecycle: Lifecycle } | undefined;
      /* collecting 是采样期展示态：进出 collecting 都不算阶段迁移，不产生事件与推送 */
      if (
        prev &&
        prev.lifecycle !== lifecycle &&
        prev.lifecycle !== "collecting" &&
        lifecycle !== "collecting"
      ) {
        eventStmt.run(n.id, prev.lifecycle, lifecycle, now);
        events++;
      }
      insertStmt.run(
        n.id, now, score.heat, lifecycle,
        m.volume24h, m.mcapSum, m.liquiditySum, m.tokenCount, m.boostCount,
        JSON.stringify({
          algo: ALGO_VERSION,
          factors: score.factors,
          changeWeighted: m.changeWeighted,
          dustCapped: score.dustCapped,
          concentration: extras.get(n.id)?.concentration ?? null,
          credibility: extras.get(n.id)?.credibility ?? null,
        })
      );
    }
  })();

  return { narratives: narratives.length, events };
}

/** 把 15 分钟快照聚合为日线（幂等），返回聚合行数；在删除过期快照前调用 */
export function aggregateTokenDaily(db: Database.Database): number {
  const rows = db
    .prepare(
      `SELECT token_id, date(ts, 'unixepoch') AS day, MAX(ts) AS mts,
              price_usd, mcap, volume_24h, liquidity
       FROM token_snapshots GROUP BY token_id, day`
    )
    .all() as Array<{
    token_id: number; day: string; price_usd: number | null;
    mcap: number | null; volume_24h: number | null; liquidity: number | null;
  }>;
  const insert = db.prepare(
    `INSERT OR REPLACE INTO token_daily (token_id, day, close_price, mcap, volume_24h, liquidity)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  db.transaction(() => {
    for (const r of rows) {
      insert.run(r.token_id, r.day, r.price_usd, r.mcap, r.volume_24h, r.liquidity);
    }
  })();
  return rows.length;
}
