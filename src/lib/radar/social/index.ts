/**
 * social/index.ts —— 社交采集编排器（统一管线）
 * 每 30 分钟由 /api/radar/cron/social 触发：
 *   开关检查 → 规则种子 → 各适配器 collect → sanitize/match/dedup/store → 小时聚合 → 保留期清理
 * 三层开关：SOCIAL_ENGINE_ENABLED（全局）→ SOCIAL_<PLATFORM>_ENABLED / social_sources.enabled（源级）→ 社区白名单。
 * 独立失败域：任何源崩溃不影响其他源，更不影响市场数据管线。
 */

import type Database from "better-sqlite3";
import { kvGet, kvSet, logIngest } from "../db";
import { sendAdminAlert } from "../tg";
import { matchNarratives } from "./match";
import {
  authorHash,
  ensureCommunity,
  ensureMatchRules,
  loadMatchRules,
  purgeSocial,
  storeMention,
  bumpHourly,
} from "./store";
import {
  blueskyAdapter,
  githubAdapter,
  hackernewsAdapter,
  makeMockAdapter,
  rssAdapter,
} from "./adapters";
import type { SocialSourceAdapter } from "./types";

/** TG 平台需要人工白名单（不自动登记社区）；其余公开源自动登记 */
const MANUAL_WHITELIST_PLATFORMS = new Set(["telegram"]);

function adapterEnabled(db: Database.Database, platform: string): boolean {
  if ((process.env.SOCIAL_ENGINE_ENABLED ?? "true") === "false") return false;
  if (process.env[`SOCIAL_${platform.toUpperCase()}_ENABLED`] === "false") return false;
  const row = db.prepare("SELECT enabled FROM social_sources WHERE platform = ?").get(platform) as
    | { enabled: number }
    | undefined;
  return row ? row.enabled === 1 : true; // 未登记 = 默认允许（默认禁用仅针对 reddit 类，登记时 enabled=0）
}

async function trackSocialFailure(db: Database.Database, source: string, ok: boolean, error?: string) {
  const key = `fail:social-${source}`;
  if (ok) {
    kvSet(db, key, "0");
    return;
  }
  const n = Number(kvGet(db, key) ?? "0") + 1;
  kvSet(db, key, String(n));
  if (n === 3) {
    await sendAdminAlert(db, `社交数据源 ${source} 连续失败 ${n} 次：${error ?? "未知"}。其余源不受影响。`);
  }
}

export interface SocialRunStats {
  sources: Record<string, { ok: boolean; items: number; matched: number; error?: string }>;
  mentionsNew: number;
  durationMs: number;
}

export async function runSocialCollect(
  db: Database.Database,
  extraAdapters: SocialSourceAdapter[] = []
): Promise<SocialRunStats> {
  const started = Date.now();
  const now = Math.floor(Date.now() / 1000);
  const stats: SocialRunStats = { sources: {}, mentionsNew: 0, durationMs: 0 };

  ensureMatchRules(db);
  const rules = loadMatchRules(db);
  if (rules.length === 0) {
    stats.durationMs = Date.now() - started;
    return stats;
  }

  const adapters: SocialSourceAdapter[] = [
    hackernewsAdapter,
    githubAdapter,
    rssAdapter,
    blueskyAdapter,
    ...extraAdapters,
  ];

  for (const adapter of adapters) {
    const name = adapter.platform;
    if (!adapter.ready() || !adapterEnabled(db, name)) continue;
    const t0 = Date.now();
    try {
      const communities = (
        db
          .prepare("SELECT external_id FROM social_communities WHERE platform = ? AND enabled = 1")
          .all(name) as { external_id: string }[]
      ).map((r) => r.external_id);

      const raw = await adapter.collect({
        communities,
        rules: rules.map((r) => ({
          narrativeId: r.narrativeId,
          keywords: r.keywords,
          aliases: r.aliases,
          tokenAddresses: r.tokenAddresses,
          projects: [],
        })),
        now,
      });

      let matched = 0;
      db.transaction(() => {
        for (const m of raw) {
          if (!m.text || !m.externalId) continue;
          const communityDbId = ensureCommunity(
            db,
            name,
            m.communityExternalId,
            m.communityExternalId,
            !MANUAL_WHITELIST_PLATFORMS.has(name)
          );
          if (communityDbId === null) continue; // 未授权社区：丢弃
          const hits = matchNarratives(m.text, rules);
          if (hits.length === 0) continue;
          const day = new Date(now * 1000).toISOString().slice(0, 10);
          for (const hit of hits) {
            const inserted = storeMention(db, m, name, communityDbId, hit.narrativeId, hit.term, now);
            if (inserted) {
              matched++;
              bumpHourly(db, hit.narrativeId, name, m.publishedAt, authorHash(name, m.authorRaw, day), communityDbId);
            }
          }
        }
      })();

      stats.sources[name] = { ok: true, items: raw.length, matched };
      stats.mentionsNew += matched;
      logIngest(db, { source: `social-${name}`, items: matched, ok: true, durationMs: Date.now() - t0 });
      await trackSocialFailure(db, name, true);
    } catch (e) {
      const msg = String(e).slice(0, 300);
      stats.sources[name] = { ok: false, items: 0, matched: 0, error: msg };
      logIngest(db, { source: `social-${name}`, items: 0, ok: false, error: msg, durationMs: Date.now() - t0 });
      await trackSocialFailure(db, name, false, msg);
    }
  }

  /* 保留期清理：每日一次（复用 kv 记时） */
  const lastPurge = Number(kvGet(db, "social_last_purge") ?? "0");
  if (now - lastPurge > 24 * 3600) {
    const p = purgeSocial(db, now);
    kvSet(db, "social_last_purge", String(now));
    logIngest(db, { source: "social-purge", items: p.mentions + p.hourly, ok: true });
  }

  stats.durationMs = Date.now() - started;
  return stats;
}

/** 测试辅助：mock 适配器快捷构造（SOCIAL_MOCK_ENABLED=true 时生效） */
export { makeMockAdapter };
