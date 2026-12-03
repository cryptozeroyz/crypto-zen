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

interface AggregateRow {
  narrative_id: number;
  token_count: number;
  volume24h: number | null;
  mcap_sum: number | null;
  liquidity_sum: number | null;
  boost_count: number | null;
  change_num: number | null;
  change_den: number | null;
}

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
      `SELECT nt.narrative_id,
              COUNT(DISTINCT t.id) AS token_count,
              SUM(COALESCE(s.volume_24h, 0)) AS volume24h,
              SUM(COALESCE(s.mcap, 0)) AS mcap_sum,
              SUM(COALESCE(s.liquidity, 0)) AS liquidity_sum,
              SUM(COALESCE(s.boosts, 0)) AS boost_count,
              SUM(s.change_24h * s.mcap) AS change_num,
              SUM(CASE WHEN s.change_24h IS NOT NULL THEN s.mcap END) AS change_den
       FROM narrative_tokens nt
       JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0
       JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) latest
         ON latest.token_id = t.id
       JOIN token_snapshots s ON s.token_id = t.id AND s.ts = latest.mts
       WHERE nt.reviewed = 1 AND nt.removed_at IS NULL AND s.ts >= ?
         AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')
       GROUP BY nt.narrative_id`
    )
    .all(now - FRESH_SEC) as AggregateRow[];
  const byNarrative = new Map(rows.map((r) => [r.narrative_id, r]));

  const metrics: NarrativeMetrics[] = narratives.map((n) => {
    const r = byNarrative.get(n.id);
    return {
      narrativeId: n.id,
      volume24h: r?.volume24h ?? 0,
      mcapSum: r?.mcap_sum ?? 0,
      liquiditySum: r?.liquidity_sum ?? 0,
      tokenCount: r?.token_count ?? 0,
      boostCount: r?.boost_count ?? 0,
      changeWeighted: r && r.change_den ? (r.change_num ?? 0) / r.change_den : 0,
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
        JSON.stringify({ factors: score.factors, changeWeighted: m.changeWeighted, dustCapped: score.dustCapped })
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
