/**
 * social/store.ts —— 命中事件入库：脱敏哈希 / 社区登记 / 去重幂等 / 规则自动种子
 */

import crypto from "node:crypto";
import type Database from "better-sqlite3";
import { sanitizeText } from "../schema";
import { parseTerms, type MatchRule } from "./match";
import type { RawMention } from "./types";

/** 作者脱敏：sha256(platform + author + 日轮换盐)；盐种子来自 env，绝不入库 */
export function authorHash(platform: string, authorRaw: string | null, day: string): string | null {
  if (!authorRaw) return null;
  const seed = process.env.SOCIAL_AUTHOR_SALT_SEED || process.env.RADAR_CRON_SECRET || "memeradar";
  return crypto.createHash("sha256").update(`${platform}:${authorRaw}:${day}:${seed}`).digest("hex").slice(0, 24);
}

/** 确保社区已登记（自动登记的社区 enabled=1，授权备注标记来源；TG 群例外——必须人工白名单） */
export function ensureCommunity(
  db: Database.Database,
  platform: string,
  externalId: string,
  displayName: string,
  auto = true
): number | null {
  const row = db
    .prepare("SELECT id, enabled FROM social_communities WHERE platform = ? AND external_id = ?")
    .get(platform, externalId) as { id: number; enabled: number } | undefined;
  if (row) return row.enabled ? row.id : null;
  if (!auto) return null; // TG 等敏感源：未人工登记 = 丢弃
  db.prepare(
    "INSERT INTO social_communities (platform, external_id, display_name, authorized_by) VALUES (?, ?, ?, ?)"
  ).run(platform, externalId, sanitizeText(displayName, 80), "auto:public-source");
  return (db.prepare("SELECT id FROM social_communities WHERE platform = ? AND external_id = ?").get(platform, externalId) as { id: number }).id;
}

/** 规则自动种子：叙事无规则行时从 narratives.keywords 派生（管理员后续可在后台改） */
export function ensureMatchRules(db: Database.Database): void {
  const missing = db
    .prepare(
      `SELECT n.id, n.keywords FROM narratives n
       LEFT JOIN social_match_rules r ON r.narrative_id = n.id
       WHERE n.status = 'active' AND n.is_simulated = 0 AND r.id IS NULL`
    )
    .all() as { id: number; keywords: string }[];
  const ins = db.prepare(
    "INSERT INTO social_match_rules (narrative_id, keywords) VALUES (?, ?)"
  );
  for (const m of missing) ins.run(m.id, m.keywords ?? "");
}

export function loadMatchRules(db: Database.Database): MatchRule[] {
  const rows = db
    .prepare(
      `SELECT r.narrative_id, r.keywords, r.aliases, r.excluded, r.token_addresses
       FROM social_match_rules r JOIN narratives n ON n.id = r.narrative_id
       WHERE n.status = 'active' AND n.is_simulated = 0`
    )
    .all() as Array<{ narrative_id: number; keywords: string; aliases: string; excluded: string; token_addresses: string }>;
  return rows.map((r) => ({
    narrativeId: r.narrative_id,
    keywords: parseTerms(r.keywords),
    aliases: parseTerms(r.aliases),
    excluded: parseTerms(r.excluded),
    tokenAddresses: parseTerms(r.token_addresses),
  }));
}

/** 入库一条命中（同一消息命中多叙事 → 每叙事一行，external_id 加 #nid 后缀防冲突；全局统计按原始 id 去重） */
export function storeMention(
  db: Database.Database,
  m: RawMention,
  platform: string,
  communityDbId: number,
  narrativeId: number | null,
  matchedTerm: string,
  now: number
): boolean {
  const day = new Date(now * 1000).toISOString().slice(0, 10);
  const extId = narrativeId !== null ? `${m.externalId}#${narrativeId}` : m.externalId;
  const r = db
    .prepare(
      `INSERT OR IGNORE INTO social_mentions
       (platform, community_id, narrative_id, external_id, author_hash, matched_term, excerpt, published_at, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      platform,
      communityDbId,
      narrativeId,
      extId.slice(0, 200),
      authorHash(platform, m.authorRaw, day),
      sanitizeText(matchedTerm, 40),
      sanitizeText(m.text, 120),
      m.publishedAt,
      now
    );
  return r.changes > 0;
}

/** 小时聚合（插入 mention 成功后调用；幂等靠 mention 去重保证） */
export function bumpHourly(
  db: Database.Database,
  narrativeId: number,
  platform: string,
  publishedAt: number,
  authorHashVal: string | null,
  communityDbId: number
): void {
  const hourTs = publishedAt - (publishedAt % 3600);
  db.prepare(
    `INSERT INTO social_metrics_hourly (narrative_id, platform, hour_ts, mentions, unique_authors, communities)
     VALUES (?, ?, ?, 1, ?, 1)
     ON CONFLICT(narrative_id, platform, hour_ts) DO UPDATE SET
       mentions = mentions + 1`
  ).run(narrativeId, platform, hourTs, authorHashVal ? 1 : 0);
  void communityDbId; // 社区数在打分阶段按 distinct 现算，这里保持轻量
}

/** 每日清理：14 天片段 / 90 天小时聚合（聚合进日表后删除） */
export function purgeSocial(db: Database.Database, now: number): { mentions: number; hourly: number } {
  const old = db.prepare("DELETE FROM social_mentions WHERE fetched_at < ?").run(now - 14 * 86400).changes;
  const oldHourTs = now - 90 * 86400;
  const toDaily = db
    .prepare(
      `SELECT narrative_id, platform, date(hour_ts, 'unixepoch') AS day,
              SUM(mentions) AS m, SUM(unique_authors) AS ua
       FROM social_metrics_hourly WHERE hour_ts < ? GROUP BY narrative_id, platform, day`
    )
    .all(oldHourTs) as Array<{ narrative_id: number; platform: string; day: string; m: number; ua: number }>;
  const insDaily = db.prepare(
    `INSERT INTO social_metrics_daily (narrative_id, platform, day, mentions, unique_authors, communities)
     VALUES (?, ?, ?, ?, ?, 0)
     ON CONFLICT(narrative_id, platform, day) DO UPDATE SET mentions = excluded.mentions, unique_authors = excluded.unique_authors`
  );
  db.transaction(() => {
    for (const r of toDaily) insDaily.run(r.narrative_id, r.platform, r.day, r.m, r.ua);
  })();
  const oldHourly = db.prepare("DELETE FROM social_metrics_hourly WHERE hour_ts < ?").run(oldHourTs).changes;
  if (old > 0 || oldHourly > 0) {
    db.prepare("INSERT INTO social_purge_log (scope, deleted) VALUES ('retention', ?)").run(old + oldHourly);
  }
  return { mentions: old, hourly: oldHourly };
}
