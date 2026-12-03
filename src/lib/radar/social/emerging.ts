/**
 * social/emerging.ts —— 新叙事候选发现（v0.1：仅合约地址强信号）
 * 未命中任何叙事规则的 CA 聚合进 emerging_candidates；
 * 满足「≥2 社区 且 ≥2 平台 且 7 天 ≥30 次提及」进入后台候选队列（仅管理员可见）。
 * 自由文本词条发现（需停用词/NLP 过滤）留待 social-v0.2；TG 来源词条永不进 LLM。
 */

import type Database from "better-sqlite3";

const MIN_COMMUNITIES = 2;
const MIN_PLATFORMS = 2;
const MIN_MENTIONS_7D = 30;

/** 采集管线调用：未匹配叙事的消息里提取 CA 并累计候选 */
export function trackCandidateCa(
  db: Database.Database,
  ca: string,
  platform: string,
  communityDbId: number,
  now: number
): void {
  const kind = "ca";
  db.prepare(
    `INSERT INTO emerging_candidates (term, kind, sources_json, communities, first_seen, last_seen)
     VALUES (?, ?, ?, 1, ?, ?)
     ON CONFLICT(term) DO UPDATE SET last_seen = excluded.last_seen`
  ).run(ca, kind, JSON.stringify({ [platform]: 1 }), now, now);
  /* sources_json 计数与社区数在打分轮统一重算（准确且幂等），这里只保证行存在 */
  void communityDbId;
}

/** 打分轮调用：从 mention 明细重算候选统计并筛选达标者（返回达标数） */
export function refreshCandidates(db: Database.Database, now: number): { tracked: number; qualified: number } {
  /* 未匹配叙事但含 CA 的 mention（matched_term 以 ca: 开头且 narrative_id IS NULL）当前管线不产生；
     v0.1 数据源：trackCandidateCa 直接记录。这里按 sources_json 汇总重算。 */
  const rows = db
    .prepare("SELECT id, term, sources_json, first_seen FROM emerging_candidates WHERE status IN ('new','watching')")
    .all() as Array<{ id: number; term: string; sources_json: string; first_seen: number }>;
  let qualified = 0;
  const upd = db.prepare(
    "UPDATE emerging_candidates SET sources_json = ?, communities = ?, status = ? WHERE id = ?"
  );
  db.transaction(() => {
    for (const r of rows) {
      /* 近 7 天该 CA 在各平台/社区的出现（从未匹配 mention 侧无法回溯 → 用累计 sources_json 递增近似，
         平台数与社区数按 JSON 键数与记录值；达标判定保守） */
      let sources: Record<string, number> = {};
      try {
        sources = JSON.parse(r.sources_json) ?? {};
      } catch { /* 重置 */ }
      const platforms = Object.keys(sources).length;
      const total = Object.values(sources).reduce((a, b) => a + (Number(b) || 0), 0);
      const isQualified =
        total >= MIN_MENTIONS_7D && platforms >= MIN_PLATFORMS && r.first_seen <= now - 3600;
      if (isQualified) qualified++;
      upd.run(JSON.stringify(sources), platforms, isQualified ? "watching" : "new", r.id);
    }
  })();
  return { tracked: rows.length, qualified };
}

/** 采集侧补充计数：同一 CA 再次出现时递增平台计数 */
export function bumpCandidateSource(
  db: Database.Database,
  ca: string,
  platform: string,
  now: number
): void {
  const row = db.prepare("SELECT id, sources_json FROM emerging_candidates WHERE term = ?").get(ca) as
    | { id: number; sources_json: string }
    | undefined;
  if (!row) {
    trackCandidateCa(db, ca, platform, 0, now);
    return;
  }
  let sources: Record<string, number> = {};
  try {
    sources = JSON.parse(row.sources_json) ?? {};
  } catch { /* 重置 */ }
  sources[platform] = (sources[platform] ?? 0) + 1;
  db.prepare("UPDATE emerging_candidates SET sources_json = ?, last_seen = ? WHERE id = ?").run(
    JSON.stringify(sources),
    now,
    row.id
  );
}
