/**
 * queries.ts —— MemeRadar 公开页面的只读数据层
 * - 全部查询强制 is_simulated = 0（演示数据永不进公开页）
 * - 30 秒进程内缓存：吸收突发流量，SQLite 本地查询本身 <10ms
 * - 任何异常返回空态（CI 构建机上没有 radar.db，页面必须能渲染"预热中"）
 */

import { radarDb, lastOkIngestAt, recentIngestLogs } from "./db";
import type { Lifecycle } from "./heat";

const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { at: number; data: unknown }>();

function memo<T>(key: string, fn: () => T, fallback: T): T {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data as T;
  try {
    const data = fn();
    cache.set(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    console.error(`[radar/queries] ${key} 查询失败:`, e);
    return fallback;
  }
}

export interface LeaderboardRow {
  slug: string;
  name_en: string;
  name_zh: string;
  category: string;
  heat: number;
  lifecycle: Lifecycle;
  tokenCount: number;
  volume24h: number;
  /** 24h 热度变化（无昨天数据为 null） */
  heatDelta24h: number | null;
  /** 排名变化：24h 前名次 - 当前名次（正=上升；无昨天数据为 null） */
  rankDelta24h: number | null;
  /** 近 7 天热度迷你走势（≤42 点，升序） */
  spark: number[];
  /** 代表代币图片（最多 3 个） */
  tokenImages: string[];
}

export function getLeaderboard(chain?: string | null): LeaderboardRow[] {
  return memo(
    `leaderboard:${chain ?? "all"}`,
    () => {
      const db = radarDb();
      const now = Math.floor(Date.now() / 1000);
      /* 链过滤：代币数/成交量换成该链内聚合（INNER JOIN 排除该链无代币的叙事）；热度/阶段保持全局口径 */
      const chainJoin = chain
        ? `JOIN (
             SELECT nt.narrative_id, COUNT(DISTINCT t.id) AS cnt, SUM(COALESCE(s.volume_24h, 0)) AS vol
             FROM narrative_tokens nt
             JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0 AND t.chain = ?
             LEFT JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) l ON l.token_id = t.id
             LEFT JOIN token_snapshots s ON s.token_id = t.id AND s.ts = l.mts
             WHERE nt.reviewed = 1 AND nt.removed_at IS NULL
             GROUP BY nt.narrative_id
           ) agg ON agg.narrative_id = n.id`
        : "";
      const tokenCountExpr = chain ? "agg.cnt" : "h.token_count";
      const volumeExpr = chain ? "agg.vol" : "h.volume_24h";
      const rows = db
        .prepare(
          `SELECT n.id AS nid, n.slug, n.name_en, n.name_zh, n.category,
                  h.heat, h.lifecycle, ${tokenCountExpr} AS token_count, ${volumeExpr} AS volume_24h,
                  (SELECT h2.heat FROM narrative_heat_snapshots h2
                    WHERE h2.narrative_id = h.narrative_id AND h2.ts <= ? ORDER BY h2.ts DESC LIMIT 1) AS heat_24h_ago
           FROM narratives n
           JOIN narrative_heat_snapshots h ON h.narrative_id = n.id
             AND h.ts = (SELECT MAX(ts) FROM narrative_heat_snapshots WHERE narrative_id = n.id)
           ${chainJoin}
           WHERE n.status = 'active' AND n.is_simulated = 0
           ORDER BY h.heat DESC, n.id ASC`
        )
        .all(...(chain ? [now - 86400, chain] : [now - 86400])) as Array<{
        nid: number; slug: string; name_en: string; name_zh: string; category: string;
        heat: number; lifecycle: Lifecycle; token_count: number;
        volume_24h: number | null; heat_24h_ago: number | null;
      }>;

      /* 24h 前排名（仅在有昨天数据的叙事之间比较） */
      const ranked24h = rows
        .filter((r) => r.heat_24h_ago !== null)
        .sort((a, b) => (b.heat_24h_ago ?? 0) - (a.heat_24h_ago ?? 0));
      const rank24hBySlug = new Map(ranked24h.map((r, i) => [r.slug, i + 1]));

      /* 7 天迷你走势：一次取全部叙事，按叙事分组抽稀到 ≤42 点 */
      const sparkRows = db
        .prepare(
          "SELECT narrative_id, ts, heat FROM narrative_heat_snapshots WHERE ts >= ? ORDER BY ts ASC"
        )
        .all(now - 7 * 86400) as { narrative_id: number; ts: number; heat: number }[];
      const sparkByNid = new Map<number, number[]>();
      {
        const grouped = new Map<number, number[]>();
        for (const r of sparkRows) {
          const g = grouped.get(r.narrative_id) ?? [];
          g.push(r.heat);
          grouped.set(r.narrative_id, g);
        }
        for (const [nid, arr] of grouped) {
          const step = Math.max(1, Math.ceil(arr.length / 42));
          sparkByNid.set(nid, arr.filter((_, i) => i % step === 0 || i === arr.length - 1));
        }
      }

      const imgStmt = db.prepare(
        `SELECT t.image_url FROM narrative_tokens nt
         JOIN tokens t ON t.id = nt.token_id AND t.banned = 0
         JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) latest ON latest.token_id = t.id
         JOIN token_snapshots s ON s.token_id = t.id AND s.ts = latest.mts
         WHERE nt.narrative_id = (SELECT id FROM narratives WHERE slug = ?)
           AND nt.reviewed = 1 AND nt.removed_at IS NULL AND t.image_url IS NOT NULL
           AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')
           ${chain ? "AND t.chain = ?" : ""}
         ORDER BY COALESCE(s.volume_24h, 0) DESC LIMIT 3`
      );

      return rows.map((r, idx) => ({
        slug: r.slug,
        name_en: r.name_en,
        name_zh: r.name_zh,
        category: r.category,
        heat: r.heat,
        lifecycle: r.lifecycle,
        tokenCount: r.token_count,
        volume24h: r.volume_24h ?? 0,
        heatDelta24h: r.heat_24h_ago === null ? null : Math.round((r.heat - r.heat_24h_ago) * 10) / 10,
        rankDelta24h: rank24hBySlug.has(r.slug) ? (rank24hBySlug.get(r.slug) as number) - (idx + 1) : null,
        spark: sparkByNid.get(r.nid) ?? [],
        tokenImages: (imgStmt.all(...(chain ? [r.slug, chain] : [r.slug])) as { image_url: string }[]).map((x) => x.image_url),
      }));
    },
    []
  );
}

export interface NarrativeTokenRow {
  symbol: string;
  name: string;
  chain: string;
  address: string;
  image_url: string | null;
  price: number | null;
  change24h: number | null;
  mcap: number | null;
  volume24h: number | null;
  /** 快照超过 1 小时未更新（不参与计分，与热度引擎同口径） */
  stale: boolean;
}

export interface NarrativeDetail {
  slug: string;
  name_en: string;
  name_zh: string;
  desc_en: string;
  desc_zh: string;
  category: string;
  created_at: string;
  heat: number;
  lifecycle: Lifecycle;
  factors: { volume: number; change: number; liquidity: number; tokenCount: number; boost: number } | null;
  /** P2-4：算法版本 / 成交量集中度 / 数据可信度（旧快照无这些字段时为 null） */
  algo: string | null;
  concentration: { top1: number; top3: number } | null;
  credibility: { dexShare: number; nullVolShare: number; scored: number } | null;
  volume24h: number;
  mcapSum: number;
  liquiditySum: number;
  tokenCount: number;
  updatedAt: number;
  tokens: NarrativeTokenRow[];
  /** 实际计入本轮评分（快照新鲜）的代币数——与列表口径并列展示，消除"两个数字"困惑 */
  scoredCount: number;
  /** 热度历史（升序，最多 ~500 点） */
  series: { t: number; heat: number }[];
  /** AI 摘要（阶段 4 生成；无则 null，页面回退到 desc） */
  summary_en: string | null;
  summary_zh: string | null;
  summary_asof: string | null;
}

export function getNarrativeDetail(slug: string): NarrativeDetail | null {
  return memo(
    `narrative:${slug}`,
    () => {
      const db = radarDb();
      const n = db
        .prepare(
          "SELECT id, slug, name_en, name_zh, desc_en, desc_zh, category, created_at FROM narratives WHERE slug = ? AND status != 'archived' AND is_simulated = 0"
        )
        .get(slug) as
        | { id: number; slug: string; name_en: string; name_zh: string; desc_en: string; desc_zh: string; category: string; created_at: string }
        | undefined;
      if (!n) return null;

      const h = db
        .prepare(
          "SELECT ts, heat, lifecycle, volume_24h, mcap_sum, liquidity_sum, token_count, factors_json FROM narrative_heat_snapshots WHERE narrative_id = ? ORDER BY ts DESC LIMIT 1"
        )
        .get(n.id) as
        | { ts: number; heat: number; lifecycle: Lifecycle; volume_24h: number | null; mcap_sum: number | null; liquidity_sum: number | null; token_count: number; factors_json: string }
        | undefined;

      const freshAfter = Math.floor(Date.now() / 1000) - 3600;
      const rawTokens = db
        .prepare(
          `SELECT t.symbol, t.name, t.chain, t.address, t.image_url,
                  s.price_usd AS price, s.change_24h AS change24h, s.mcap, s.volume_24h AS volume24h,
                  s.ts AS snap_ts
           FROM narrative_tokens nt
           JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0
           LEFT JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) latest ON latest.token_id = t.id
           LEFT JOIN token_snapshots s ON s.token_id = t.id AND s.ts = latest.mts
           WHERE nt.narrative_id = ? AND nt.reviewed = 1 AND nt.removed_at IS NULL
             AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')
           ORDER BY COALESCE(s.volume_24h, 0) DESC LIMIT 50`
        )
        .all(n.id) as Array<NarrativeTokenRow & { snap_ts: number | null }>;
      const tokens: NarrativeTokenRow[] = rawTokens.map(({ snap_ts, ...rest }) => ({
        ...rest,
        stale: snap_ts === null || snap_ts < freshAfter,
      }));
      const scoredCount = tokens.filter((tk) => !tk.stale).length;

      /* 热度历史：30 天窗口，超过 500 点按步长抽稀 */
      const since = Math.floor(Date.now() / 1000) - 30 * 86400;
      const raw = db
        .prepare("SELECT ts, heat FROM narrative_heat_snapshots WHERE narrative_id = ? AND ts >= ? ORDER BY ts ASC")
        .all(n.id, since) as { ts: number; heat: number }[];
      const step = Math.max(1, Math.ceil(raw.length / 500));
      const series = raw.filter((_, i) => i % step === 0 || i === raw.length - 1).map((p) => ({ t: p.ts, heat: p.heat }));

      const summaryStmt = db.prepare(
        "SELECT content, data_asof FROM ai_contents WHERE kind = 'summary' AND ref_slug = ? AND lang = ? ORDER BY created_at DESC LIMIT 1"
      );
      const sumEn = summaryStmt.get(slug, "en") as { content: string; data_asof: string } | undefined;
      const sumZh = summaryStmt.get(slug, "zh") as { content: string; data_asof: string } | undefined;

      let factors: NarrativeDetail["factors"] = null;
      let algo: string | null = null;
      let concentration: NarrativeDetail["concentration"] = null;
      let credibility: NarrativeDetail["credibility"] = null;
      try {
        const fj = h ? JSON.parse(h.factors_json) : null;
        factors = fj?.factors ?? null;
        algo = typeof fj?.algo === "string" ? fj.algo : null;
        concentration = fj?.concentration ?? null;
        credibility = fj?.credibility ?? null;
      } catch { /* 忽略坏 JSON */ }

      return {
        slug: n.slug,
        name_en: n.name_en,
        name_zh: n.name_zh,
        desc_en: n.desc_en,
        desc_zh: n.desc_zh,
        category: n.category,
        created_at: n.created_at,
        heat: h?.heat ?? 0,
        lifecycle: h?.lifecycle ?? "emerging",
        factors,
        algo,
        concentration,
        credibility,
        volume24h: h?.volume_24h ?? 0,
        mcapSum: h?.mcap_sum ?? 0,
        liquiditySum: h?.liquidity_sum ?? 0,
        tokenCount: h?.token_count ?? 0,
        updatedAt: h?.ts ?? 0,
        tokens,
        scoredCount,
        series,
        summary_en: sumEn?.content ?? null,
        summary_zh: sumZh?.content ?? null,
        summary_asof: sumEn?.data_asof ?? sumZh?.data_asof ?? null,
      };
    },
    null
  );
}

/** 全部活跃叙事 slug（generateStaticParams / sitemap 用；CI 上为空数组） */
export function getNarrativeSlugs(): string[] {
  return memo(
    "slugs",
    () => {
      const db = radarDb();
      return (
        db.prepare("SELECT slug FROM narratives WHERE status = 'active' AND is_simulated = 0").all() as {
          slug: string;
        }[]
      ).map((r) => r.slug);
    },
    []
  );
}

export interface BriefRow {
  brief_date: string;
  lang: string;
  content: string;
  data_asof: string;
  created_at: string;
}

export function getBriefs(lang: "en" | "zh", limit = 30): BriefRow[] {
  return memo(
    `briefs:${lang}`,
    () => {
      const db = radarDb();
      return db
        .prepare(
          "SELECT brief_date, lang, content, data_asof, created_at FROM ai_contents WHERE kind = 'brief' AND lang = ? ORDER BY brief_date DESC LIMIT ?"
        )
        .all(lang, limit) as BriefRow[];
    },
    []
  );
}

export function getBriefByDate(lang: "en" | "zh", date: string): BriefRow | null {
  return memo(
    `brief:${lang}:${date}`,
    () => {
      const db = radarDb();
      const row = db
        .prepare(
          "SELECT brief_date, lang, content, data_asof, created_at FROM ai_contents WHERE kind = 'brief' AND lang = ? AND brief_date = ? ORDER BY created_at DESC LIMIT 1"
        )
        .get(lang, date) as BriefRow | undefined;
      return row ?? null;
    },
    null
  );
}

/** 数据覆盖状态条（批次 C）：追踪规模 + 各数据源最近状态 */
export interface CoverageStats {
  tokens: number;
  narratives: number;
  lastOkIngestAt: number | null;
  sources: Record<string, boolean>;
}

export function getCoverageStats(): CoverageStats {
  return memo(
    "coverage",
    () => {
      const db = radarDb();
      const tokens = (db.prepare("SELECT COUNT(*) n FROM tokens WHERE is_simulated = 0 AND banned = 0").get() as { n: number }).n;
      const narratives = (db.prepare("SELECT COUNT(*) n FROM narratives WHERE status = 'active' AND is_simulated = 0").get() as { n: number }).n;
      const last = lastOkIngestAt(db);
      const sources: Record<string, boolean> = {};
      for (const row of recentIngestLogs(db, 15)) {
        if (!(row.source in sources)) sources[row.source] = row.ok === 1;
      }
      return { tokens, narratives, lastOkIngestAt: last, sources };
    },
    { tokens: 0, narratives: 0, lastOkIngestAt: null, sources: {} }
  );
}

/** 叙事轮动矩阵（批次 C）：当前热度 vs 1/3/7 天前的热度差（百分点） */
export interface RotationRow {
  slug: string;
  name_en: string;
  name_zh: string;
  heat: number;
  lifecycle: Lifecycle;
  /** 24h 成交量（气泡大小） */
  volume24h: number;
  d1: number | null;
  d3: number | null;
  d7: number | null;
}

export function getRotationMatrix(limit = 16): RotationRow[] {
  return memo(
    `rotation:${limit}`,
    () => {
      const db = radarDb();
      const now = Math.floor(Date.now() / 1000);
      const rows = db
        .prepare(
          `SELECT n.slug, n.name_en, n.name_zh, h.heat, h.lifecycle, h.volume_24h,
                  (SELECT h1.heat FROM narrative_heat_snapshots h1 WHERE h1.narrative_id = h.narrative_id AND h1.ts <= ? ORDER BY h1.ts DESC LIMIT 1) AS h1d,
                  (SELECT h3.heat FROM narrative_heat_snapshots h3 WHERE h3.narrative_id = h.narrative_id AND h3.ts <= ? ORDER BY h3.ts DESC LIMIT 1) AS h3d,
                  (SELECT h7.heat FROM narrative_heat_snapshots h7 WHERE h7.narrative_id = h.narrative_id AND h7.ts <= ? ORDER BY h7.ts DESC LIMIT 1) AS h7d
           FROM narratives n
           JOIN narrative_heat_snapshots h ON h.narrative_id = n.id
             AND h.ts = (SELECT MAX(ts) FROM narrative_heat_snapshots WHERE narrative_id = n.id)
           WHERE n.status = 'active' AND n.is_simulated = 0
           ORDER BY h.heat DESC LIMIT ?`
        )
        .all(now - 86400, now - 3 * 86400, now - 7 * 86400, limit) as Array<{
        slug: string; name_en: string; name_zh: string; heat: number; lifecycle: Lifecycle;
        volume_24h: number | null; h1d: number | null; h3d: number | null; h7d: number | null;
      }>;
      const delta = (cur: number, prev: number | null) =>
        prev === null ? null : Math.round((cur - prev) * 10) / 10;
      return rows.map((r) => ({
        slug: r.slug,
        name_en: r.name_en,
        name_zh: r.name_zh,
        heat: r.heat,
        lifecycle: r.lifecycle,
        volume24h: r.volume_24h ?? 0,
        d1: delta(r.heat, r.h1d),
        d3: delta(r.heat, r.h3d),
        d7: delta(r.heat, r.h7d),
      }));
    },
    []
  );
}

/* ================= V0.3 S4：社交数据查询 ================= */

export interface SocialDetail {
  state: "ok" | "collecting" | "n/a";
  score: number | null;
  algo: string | null;
  mentions1h: number;
  mentions24h: number;
  mentions7d: number;
  /** 24h 社交动量：(m24-prev24)/prev24，无基数为 null */
  momentum24h: number | null;
  communities: number;
  platforms: number;
  coverage: Array<{ platform: string; healthy: boolean; mentions24h: number }>;
  /** 7 天逐小时提及量（走势图） */
  series: number[];
  updatedAt: number;
}

export function getSocialDetail(slug: string): SocialDetail | null {
  return memo(
    `social:${slug}`,
    () => {
      const db = radarDb();
      const n = db.prepare("SELECT id FROM narratives WHERE slug = ?").get(slug) as { id: number } | undefined;
      if (!n) return null;
      const snap = db
        .prepare("SELECT ts, score, state, factors_json FROM social_score_snapshots WHERE narrative_id = ? ORDER BY ts DESC LIMIT 1")
        .get(n.id) as { ts: number; score: number | null; state: string; factors_json: string } | undefined;
      if (!snap) return null;
      const now = Math.floor(Date.now() / 1000);
      const win = db
        .prepare(
          `SELECT
             SUM(CASE WHEN hour_ts >= ? THEN mentions END) AS m1,
             SUM(CASE WHEN hour_ts >= ? THEN mentions END) AS m24,
             SUM(CASE WHEN hour_ts >= ? THEN mentions END) AS m7d,
             SUM(CASE WHEN hour_ts >= ? AND hour_ts < ? THEN mentions END) AS prev24
           FROM social_metrics_hourly WHERE narrative_id = ? AND hour_ts >= ?`
        )
        .get(now - 3600, now - 86400, now - 7 * 86400, now - 2 * 86400, now - 86400, n.id, now - 7 * 86400) as {
        m1: number | null; m24: number | null; m7d: number | null; prev24: number | null;
      };
      const breadth = db
        .prepare(
          `SELECT COUNT(DISTINCT community_id) comms, COUNT(DISTINCT platform) plats
           FROM social_mentions WHERE narrative_id = ? AND published_at >= ?`
        )
        .get(n.id, now - 7 * 86400) as { comms: number; plats: number };
      let coverage: SocialDetail["coverage"] = [];
      let algo: string | null = null;
      try {
        const fj = JSON.parse(snap.factors_json);
        algo = typeof fj?.algo === "string" ? fj.algo : null;
        if (fj?.platforms && typeof fj.platforms === "object") {
          coverage = Object.entries(fj.platforms as Record<string, { healthy?: boolean; mentions24h?: number }>).map(
            ([platform, v]) => ({ platform, healthy: v?.healthy !== false, mentions24h: v?.mentions24h ?? 0 })
          );
        }
      } catch { /* 忽略 */ }
      const seriesRows = db
        .prepare(
          `SELECT hour_ts, SUM(mentions) m FROM social_metrics_hourly
           WHERE narrative_id = ? AND hour_ts >= ? GROUP BY hour_ts ORDER BY hour_ts ASC`
        )
        .all(n.id, now - 7 * 86400) as Array<{ hour_ts: number; m: number }>;
      const m24 = win.m24 ?? 0;
      const prev24 = win.prev24 ?? 0;
      return {
        state: (snap.state as SocialDetail["state"]) ?? "n/a",
        score: snap.score,
        algo,
        mentions1h: win.m1 ?? 0,
        mentions24h: m24,
        mentions7d: win.m7d ?? 0,
        momentum24h: prev24 > 0 ? Math.round(((m24 - prev24) / prev24) * 100) / 100 : m24 > 0 ? 1 : null,
        communities: breadth.comms,
        platforms: breadth.plats,
        coverage,
        series: seriesRows.map((r) => r.m),
        updatedAt: snap.ts,
      };
    },
    null
  );
}

/** Market × Social 矩阵行：热度（Y）× 社交动量（X）× 提及量（气泡） */
export interface MarketSocialRow {
  slug: string;
  name_en: string;
  name_zh: string;
  heat: number;
  momentum: number | null; // 截断到 [-1, 3]
  mentions24h: number;
}

export function getMarketSocialMatrix(limit = 16): MarketSocialRow[] {
  return memo(
    `ms-matrix:${limit}`,
    () => {
      const db = radarDb();
      const now = Math.floor(Date.now() / 1000);
      const rows = db
        .prepare(
          `SELECT n.slug, n.name_en, n.name_zh, h.heat,
                  (SELECT SUM(CASE WHEN sm.hour_ts >= ? THEN sm.mentions END) FROM social_metrics_hourly sm WHERE sm.narrative_id = n.id) AS m24,
                  (SELECT SUM(CASE WHEN sm.hour_ts >= ? AND sm.hour_ts < ? THEN sm.mentions END) FROM social_metrics_hourly sm WHERE sm.narrative_id = n.id) AS prev24,
                  (SELECT ss.state FROM social_score_snapshots ss WHERE ss.narrative_id = n.id ORDER BY ss.ts DESC LIMIT 1) AS sstate
           FROM narratives n
           JOIN narrative_heat_snapshots h ON h.narrative_id = n.id
             AND h.ts = (SELECT MAX(ts) FROM narrative_heat_snapshots WHERE narrative_id = n.id)
           WHERE n.status = 'active' AND n.is_simulated = 0
           ORDER BY h.heat DESC LIMIT ?`
        )
        .all(now - 86400, now - 2 * 86400, now - 86400, limit * 2) as Array<{
        slug: string; name_en: string; name_zh: string; heat: number;
        m24: number | null; prev24: number | null; sstate: string | null;
      }>;
      const out: MarketSocialRow[] = [];
      for (const r of rows) {
        if (r.sstate !== "ok") continue; // 社交样本不足的叙事不入矩阵（宁缺毋假）
        const m24 = r.m24 ?? 0;
        const prev24 = r.prev24 ?? 0;
        const momentum = prev24 > 0 ? (m24 - prev24) / prev24 : m24 > 0 ? 1 : 0;
        out.push({
          slug: r.slug, name_en: r.name_en, name_zh: r.name_zh, heat: r.heat,
          momentum: Math.max(-1, Math.min(3, Math.round(momentum * 100) / 100)),
          mentions24h: m24,
        });
        if (out.length >= limit) break;
      }
      return out;
    },
    []
  );
}

/** 榜单行社交徽标：24h 提及量 + 动量方向 */
export function getSocialBadgeMap(): Map<string, { m24: number; up: boolean | null }> {
  return memo(
    "social-badges",
    () => {
      const db = radarDb();
      const now = Math.floor(Date.now() / 1000);
      const rows = db
        .prepare(
          `SELECT n.slug,
                  SUM(CASE WHEN sm.hour_ts >= ? THEN sm.mentions END) AS m24,
                  SUM(CASE WHEN sm.hour_ts >= ? AND sm.hour_ts < ? THEN sm.mentions END) AS prev24
           FROM narratives n
           JOIN social_metrics_hourly sm ON sm.narrative_id = n.id AND sm.hour_ts >= ?
           GROUP BY n.slug`
        )
        .all(now - 86400, now - 2 * 86400, now - 86400, now - 2 * 86400) as Array<{
        slug: string; m24: number | null; prev24: number | null;
      }>;
      const map = new Map<string, { m24: number; up: boolean | null }>();
      for (const r of rows) {
        const m24 = r.m24 ?? 0;
        const prev24 = r.prev24 ?? 0;
        map.set(r.slug, { m24, up: prev24 > 0 ? m24 > prev24 : m24 > 0 ? true : null });
      }
      return map;
    },
    new Map()
  );
}

/** 数据新鲜度（页脚"更新于 X 分钟前"） */
export function getDataFreshness(): number | null {
  return memo(
    "freshness",
    () => {
      const db = radarDb();
      const row = db
        .prepare("SELECT MAX(ts) AS mts FROM narrative_heat_snapshots")
        .get() as { mts: number | null };
      return row.mts;
    },
    null
  );
}
