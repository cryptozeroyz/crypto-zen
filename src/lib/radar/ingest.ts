/**
 * ingest.ts —— MemeRadar 采集管线（阶段 1：数据底座）
 * 每 15 分钟由 cron 路由触发一次：
 *   1. dex-feeds     DexScreener token-profiles + boosts（发现新代币、注意力信号）
 *   2. dex-quotes    批量行情快照（feed 新币 + 近 48h 活跃币，≤30 CA/请求）
 *   3. gecko-trending GeckoTerminal  trending pools（补充发现渠道，需署名）
 *   4. cleanup       快照保留 30 天，每日清理一次
 * 每个来源独立记 ingest_log；连续失败 ≥3 次向管理员发 TG 告警。
 */

import type Database from "better-sqlite3";
import { kvGet, kvSet, logIngest } from "./db";
import {
  dexFeedItemSchema,
  dexPairSchema,
  geckoTrendingPoolSchema,
  pickBestPair,
  splitGeckoId,
  type DexFeedItem,
  type DexPair,
  type GeckoTrendingPool,
} from "./schema";
import { sendAdminAlert } from "./tg";
import { isSupportedChain } from "./chains";
import { codexConfigured, getTokenPrices as codexPrices } from "./codex";
import { seedNarrativesIfEmpty } from "./seeds";
import { classifyPendingTokens } from "./classify";
import { aggregateTokenDaily, computeAndStoreHeat } from "./engine";

const DEX = "https://api.dexscreener.com";
const GECKO = "https://api.geckoterminal.com/api/v2";

/** 查询的 GeckoTerminal 网络 → DexScreener chainId（代币表统一用 dex 的链命名） */
const GECKO_NETWORKS: Record<string, string> = {
  solana: "solana",
  base: "base",
  bsc: "bsc",
  /* robinhood 不在 GeckoTerminal 网络列表；ethereum 等其余链暂不支持（chains.ts 白名单） */
};

const MAX_TOKENS_PER_RUN = 150; // 单次快照代币上限（控制请求量与库体积）
const ACTIVE_WINDOW_SEC = 48 * 3600; // 近 48h 有快照的币保持跟踪
const SNAPSHOT_RETENTION_SEC = 30 * 24 * 3600; // 15 分钟粒度快照保留 30 天
const FAIL_ALERT_THRESHOLD = 3;

async function fetchJson(url: string, timeoutMs = 20_000): Promise<unknown> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: "application/json" },
    // 服务端到服务端，禁止任何缓存层复用陈旧响应
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

/** 逐条 safeParse，丢弃不合格数据并计数（脏数据不进库） */
function parseList<T>(
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T } },
  list: unknown
): { items: T[]; dropped: number } {
  if (!Array.isArray(list)) return { items: [], dropped: Array.isArray(list) ? 0 : 1 };
  const items: T[] = [];
  let dropped = 0;
  for (const raw of list) {
    const r = schema.safeParse(raw);
    if (r.success && r.data !== undefined) items.push(r.data);
    else dropped++;
  }
  return { items, dropped };
}

/** 连续失败计数与告警（状态存 radar_kv，重启不丢） */
async function trackFailure(db: Database.Database, source: string, ok: boolean, error?: string) {
  const key = `fail:${source}`;
  if (ok) {
    kvSet(db, key, "0");
    return;
  }
  const n = Number(kvGet(db, key) ?? "0") + 1;
  kvSet(db, key, String(n));
  if (n === FAIL_ALERT_THRESHOLD) {
    await sendAdminAlert(db, `数据源 ${source} 连续失败 ${n} 次：${error ?? "未知错误"}。管线将继续重试。`);
  }
}

function upsertToken(
  db: Database.Database,
  t: { chain: string; address: string; symbol: string; name: string; image_url: string | null; pair_address: string | null }
): number {
  db.prepare(
    `INSERT INTO tokens (chain, address, symbol, name, image_url, pair_address)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(chain, address) DO UPDATE SET
       symbol = excluded.symbol,
       name = excluded.name,
       image_url = COALESCE(excluded.image_url, tokens.image_url),
       pair_address = COALESCE(excluded.pair_address, tokens.pair_address)`
  ).run(t.chain, t.address, t.symbol, t.name, t.image_url, t.pair_address);
  const row = db
    .prepare("SELECT id FROM tokens WHERE chain = ? AND address = ?")
    .get(t.chain, t.address) as { id: number };
  return row.id;
}

function insertSnapshot(
  db: Database.Database,
  tokenId: number,
  ts: number,
  s: { price: number | null; mcap: number | null; volume24h: number | null; liquidity: number | null; change24h: number | null; boosts: number },
  source: "dex" | "gecko" | "codex" = "dex"
): void {
  db.prepare(
    `INSERT OR REPLACE INTO token_snapshots (token_id, ts, price_usd, mcap, volume_24h, liquidity, change_24h, boosts, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(tokenId, ts, s.price, s.mcap, s.volume24h, s.liquidity, s.change24h, s.boosts, source);
}

/** 合并式写入（GeckoTerminal 用）：同轮 dex 已写的字段优先，gecko 只补空位。
 *  修复：gecko-trending 缺 mcap/change24h，原先 INSERT OR REPLACE 会把 dex 完整行覆盖成空值。 */
function insertSnapshotMerge(
  db: Database.Database,
  tokenId: number,
  ts: number,
  s: { price: number | null; mcap: number | null; volume24h: number | null; liquidity: number | null; change24h: number | null; boosts: number },
  source: "dex" | "gecko" | "codex" = "gecko"
): void {
  /* 冲突时保留原行的字段与 source（dex 先写，gecko/codex 只补空位） */
  db.prepare(
    `INSERT INTO token_snapshots (token_id, ts, price_usd, mcap, volume_24h, liquidity, change_24h, boosts, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(token_id, ts) DO UPDATE SET
       price_usd  = COALESCE(token_snapshots.price_usd,  excluded.price_usd),
       mcap       = COALESCE(token_snapshots.mcap,       excluded.mcap),
       volume_24h = COALESCE(token_snapshots.volume_24h, excluded.volume_24h),
       liquidity  = COALESCE(token_snapshots.liquidity,  excluded.liquidity),
       change_24h = COALESCE(token_snapshots.change_24h, excluded.change_24h),
       boosts     = MAX(token_snapshots.boosts, excluded.boosts)`
  ).run(tokenId, ts, s.price, s.mcap, s.volume24h, s.liquidity, s.change24h, s.boosts, source);
}

/** P2-1：GeckoTerminal 来源的代币 upsert——池名不得覆盖已有 symbol/name（历史污染根因） */
export function upsertTokenFromGecko(
  db: Database.Database,
  t: { chain: string; address: string; symbol: string; name: string; pair_address: string | null }
): number {
  db.prepare(
    `INSERT INTO tokens (chain, address, symbol, name, image_url, pair_address)
     VALUES (?, ?, ?, ?, NULL, ?)
     ON CONFLICT(chain, address) DO UPDATE SET
       pair_address = COALESCE(tokens.pair_address, excluded.pair_address)`
  ).run(t.chain, t.address, t.symbol, t.name, t.pair_address);
  return (db.prepare("SELECT id FROM tokens WHERE chain = ? AND address = ?").get(t.chain, t.address) as { id: number }).id;
}

export interface FeedToken {
  chain: string;
  address: string;
  icon: string | null;
  boost: number;
}

/**
 * 快照目标集构建（纯 DB 查询，可单测）——P0-1 修复：
 * 已确认叙事归属的代币【无条件保底】进入目标集（它们才是评分样本），
 * 再叠加本轮 feed 新币与近 48h 活跃币；150 上限只约束后两者，绝不挤掉确认币。
 */
export function buildSnapshotTargets(
  db: Database.Database,
  feedMap: Map<string, FeedToken>,
  now: number
): FeedToken[] {
  const confirmed = db
    .prepare(
      `SELECT DISTINCT t.chain, t.address FROM narrative_tokens nt
       JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0
       WHERE nt.reviewed = 1 AND nt.removed_at IS NULL
         AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')`
    )
    .all() as { chain: string; address: string }[];

  const queue = new Map<string, FeedToken>();
  /* ① 确认币保底（带上本轮 feed 里的 boost 信号，若有） */
  for (const c of confirmed) {
    const key = `${c.chain}:${c.address}`;
    const f = feedMap.get(key);
    queue.set(key, { chain: c.chain, address: c.address, icon: f?.icon ?? null, boost: f?.boost ?? 0 });
  }
  /* ② feed 新币（boost 高的优先） */
  for (const f of [...feedMap.values()].sort((a, b) => b.boost - a.boost)) {
    const key = `${f.chain}:${f.address}`;
    if (!queue.has(key)) queue.set(key, f);
  }
  /* ③ 近 48h 活跃币 */
  const recent = db
    .prepare(
      `SELECT t.chain, t.address FROM tokens t
       JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) s
         ON s.token_id = t.id
       WHERE s.mts > ? AND t.is_simulated = 0 AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')`
    )
    .all(now - ACTIVE_WINDOW_SEC) as { chain: string; address: string }[];
  for (const r of recent) {
    const key = `${r.chain}:${r.address}`;
    if (!queue.has(key)) queue.set(key, { chain: r.chain, address: r.address, icon: null, boost: 0 });
  }
  /* 上限只约束 feed+recent 部分：确认币数量超出上限时全部保留 */
  return [...queue.values()].slice(0, Math.max(MAX_TOKENS_PER_RUN, confirmed.length));
}

export interface IngestStats {
  sources: Record<string, { ok: boolean; items: number; error?: string }>;
  snapshots: number;
  durationMs: number;
}

export async function ingestOnce(db: Database.Database): Promise<IngestStats> {
  const started = Date.now();
  const now = Math.floor(Date.now() / 1000);
  const stats: IngestStats = { sources: {}, snapshots: 0, durationMs: 0 };
  const feedMap = new Map<string, FeedToken>(); // key: chain:address

  /* ---------- 0. 叙事种子（仅空表时导入一次，幂等） ---------- */
  seedNarrativesIfEmpty(db);

  /* 封禁名单（垃圾/貔貅币）：本轮采集全程跳过 */
  const banned = new Set(
    (db.prepare("SELECT chain || ':' || address AS k FROM tokens WHERE banned = 1").all() as { k: string }[]).map((r) => r.k)
  );

  /* ---------- 1. DexScreener 发现流（profiles + boosts） ---------- */
  {
    const t0 = Date.now();
    try {
      const [profiles, boostsLatest, boostsTop] = await Promise.all([
        fetchJson(`${DEX}/token-profiles/latest/v1`),
        fetchJson(`${DEX}/token-boosts/latest/v1`),
        fetchJson(`${DEX}/token-boosts/top/v1`),
      ]);
      let items = 0;
      const absorb = (list: unknown, withBoost: boolean) => {
        const { items: parsed } = parseList<DexFeedItem>(dexFeedItemSchema, list);
        items += parsed.length;
        for (const it of parsed) {
          if (!isSupportedChain(it.chainId)) continue; // 链白名单：其余链不采集
          const key = `${it.chainId}:${it.tokenAddress}`;
          if (banned.has(key)) continue; // 已封禁代币不再采集
          const cur = feedMap.get(key);
          const boost = withBoost ? Math.round(it.totalAmount ?? 0) : 0;
          if (cur) cur.boost = Math.max(cur.boost, boost);
          else feedMap.set(key, { chain: it.chainId, address: it.tokenAddress, icon: it.icon, boost });
        }
      };
      absorb(profiles, false);
      absorb(boostsLatest, true);
      absorb(boostsTop, true);
      stats.sources["dex-feeds"] = { ok: true, items };
      logIngest(db, { source: "dex-feeds", items, ok: true, durationMs: Date.now() - t0 });
      await trackFailure(db, "dex-feeds", true);
    } catch (e) {
      const msg = String(e).slice(0, 300);
      stats.sources["dex-feeds"] = { ok: false, items: 0, error: msg };
      logIngest(db, { source: "dex-feeds", items: 0, ok: false, error: msg, durationMs: Date.now() - t0 });
      await trackFailure(db, "dex-feeds", false, msg);
    }
  }

  /* ---------- 2. DexScreener 批量行情快照 ---------- */
  let targets: FeedToken[] = []; // 提升作用域：catch 里的 Codex 兜底也要用
  {
    const t0 = Date.now();
    try {
      // 跟踪集合 = 确认币保底 ∪ 本次 feed 代币 ∪ 近 48h 活跃币（见 buildSnapshotTargets）
      targets = buildSnapshotTargets(db, feedMap, now);

      let snapped = 0;
      for (let i = 0; i < targets.length; i += 30) {
        const batch = targets.slice(i, i + 30);
        const json = await fetchJson(
          `${DEX}/latest/dex/tokens/${batch.map((t) => t.address).join(",")}`
        );
        const rawPairs = (json as { pairs?: unknown })?.pairs;
        const { items: pairs } = parseList<DexPair>(dexPairSchema, rawPairs ?? []);
        for (const t of batch) {
          const best = pickBestPair(pairs, t.address, t.chain);
          if (!best || best.priceUsd == null) continue;
          const id = upsertToken(db, {
            chain: t.chain,
            address: t.address,
            symbol: best.baseToken.symbol || "?",
            name: best.baseToken.name || best.baseToken.symbol || "?",
            image_url: best.info?.imageUrl ?? t.icon,
            pair_address: best.pairAddress,
          });
          insertSnapshot(db, id, now, {
            price: best.priceUsd,
            mcap: best.marketCap ?? best.fdv,
            volume24h: best.volume?.h24 ?? null,
            liquidity: best.liquidity?.usd ?? null,
            change24h: best.priceChange?.h24 ?? null,
            boosts: t.boost,
          });
          snapped++;
        }
      }
      stats.sources["dex-quotes"] = { ok: true, items: snapped };
      stats.snapshots += snapped;
      logIngest(db, { source: "dex-quotes", items: snapped, ok: true, durationMs: Date.now() - t0 });
      await trackFailure(db, "dex-quotes", true);
    } catch (e) {
      const msg = String(e).slice(0, 300);
      stats.sources["dex-quotes"] = { ok: false, items: 0, error: msg };
      logIngest(db, { source: "dex-quotes", items: 0, ok: false, error: msg, durationMs: Date.now() - t0 });
      await trackFailure(db, "dex-quotes", false, msg);
      /* Codex 兜底（免费额度内）：主源失败时给跟踪目标补价格/流动性 */
      if (codexConfigured()) {
        try {
          const t1 = Date.now();
          const prices = await codexPrices(db, targets.slice(0, 50));
          let filled = 0;
          for (const p of prices) {
            if (p.priceUsd == null) continue;
            const tk = targets.find((t) => t.address === p.address);
            if (!tk) continue;
            const id = upsertToken(db, { chain: tk.chain, address: tk.address, symbol: "?", name: "?", image_url: tk.icon, pair_address: null });
            insertSnapshotMerge(db, id, now, { price: p.priceUsd, mcap: null, volume24h: null, liquidity: p.liquidityUsd, change24h: null, boosts: tk.boost }, "codex");
            filled++;
          }
          stats.sources["codex-fallback"] = { ok: true, items: filled };
          logIngest(db, { source: "codex-fallback", items: filled, ok: true, durationMs: Date.now() - t1 });
        } catch (e2) {
          logIngest(db, { source: "codex-fallback", items: 0, ok: false, error: String(e2).slice(0, 200) });
        }
      }
    }
  }

  /* ---------- 3. GeckoTerminal trending（补充发现；页面已按协议署名） ---------- */
  {
    const t0 = Date.now();
    try {
      let items = 0;
      for (const [network, dexChain] of Object.entries(GECKO_NETWORKS)) {
        const json = await fetchJson(`${GECKO}/networks/${network}/trending_pools?page=1`);
        const { items: pools } = parseList<GeckoTrendingPool>(
          geckoTrendingPoolSchema,
          (json as { data?: unknown })?.data ?? []
        );
        for (const pool of pools) {
          const base = splitGeckoId(pool.relationships.base_token.data.id);
          if (!base) continue;
          if (banned.has(`${dexChain}:${base.address}`)) continue; // 已封禁代币不再采集
          const volume = pool.attributes.volume_usd?.h24;
          const id = upsertTokenFromGecko(db, {
            chain: dexChain,
            address: base.address,
            symbol: pool.attributes.name.split(" / ")[0]?.slice(0, 40) || "?",
            name: pool.attributes.name,
            pair_address: pool.attributes.address,
          });
          insertSnapshotMerge(db, id, now, {
            price: pool.attributes.base_token_price_usd,
            mcap: null,
            volume24h: Number.isFinite(volume) ? (volume as number) : null,
            liquidity: pool.attributes.reserve_in_usd,
            change24h: null,
            boosts: feedMap.get(`${dexChain}:${base.address}`)?.boost ?? 0,
          });
          items++;
        }
      }
      stats.sources["gecko-trending"] = { ok: true, items };
      stats.snapshots += items;
      logIngest(db, { source: "gecko-trending", items, ok: true, durationMs: Date.now() - t0 });
      await trackFailure(db, "gecko-trending", true);
    } catch (e) {
      const msg = String(e).slice(0, 300);
      stats.sources["gecko-trending"] = { ok: false, items: 0, error: msg };
      logIngest(db, { source: "gecko-trending", items: 0, ok: false, error: msg, durationMs: Date.now() - t0 });
      await trackFailure(db, "gecko-trending", false, msg);
    }
  }

  /* ---------- 3.5 Codex 空值回填（每小时最多一次，免费额度内） ----------
     已确认归属的代币若最新快照缺价格/流动性或超过 2h 未更新，用 Codex 补齐 */
  if (codexConfigured() && now - Number(kvGet(db, "last_codex_fill") ?? "0") > 3600) {
    const t0 = Date.now();
    try {
      const gaps = db
        .prepare(
          `SELECT DISTINCT t.chain, t.address FROM narrative_tokens nt
           JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0
           LEFT JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) l ON l.token_id = t.id
           LEFT JOIN token_snapshots s ON s.token_id = t.id AND s.ts = l.mts
           WHERE nt.reviewed = 1 AND nt.removed_at IS NULL
             AND (s.price_usd IS NULL OR s.liquidity IS NULL OR s.ts < ?)
           LIMIT 25`
        )
        .all(now - 2 * 3600) as Array<{ chain: string; address: string }>;
      if (gaps.length > 0) {
        const prices = await codexPrices(db, gaps);
        let filled = 0;
        for (const p of prices) {
          if (p.priceUsd == null) continue;
          const g = gaps.find((x) => x.address === p.address);
          if (!g) continue;
          const row = db.prepare("SELECT id FROM tokens WHERE chain = ? AND address = ?").get(g.chain, g.address) as { id: number } | undefined;
          if (!row) continue;
          insertSnapshotMerge(db, row.id, now, { price: p.priceUsd, mcap: null, volume24h: null, liquidity: p.liquidityUsd, change24h: null, boosts: 0 }, "codex");
          filled++;
        }
        logIngest(db, { source: "codex-fill", items: filled, ok: true, durationMs: Date.now() - t0 });
      }
      kvSet(db, "last_codex_fill", String(now));
    } catch (e) {
      kvSet(db, "last_codex_fill", String(now)); /* 失败也记时，避免每轮重试烧钱 */
      logIngest(db, { source: "codex-fill", items: 0, ok: false, error: String(e).slice(0, 200), durationMs: Date.now() - t0 });
    }
  }

  /* ---------- 4. 代币→叙事分类（DeepTime 网关，每轮 ≤1 次 API 调用） ---------- */
  {
    const t0 = Date.now();
    try {
      const cs = await classifyPendingTokens(db);
      const done = cs.autoApproved + cs.queued + cs.skipped;
      stats.sources["classify"] = { ok: true, items: done };
      logIngest(db, {
        source: "classify",
        items: done,
        ok: true,
        durationMs: Date.now() - t0,
      });
      await trackFailure(db, "classify", true);
    } catch (e) {
      const msg = String(e).slice(0, 300);
      stats.sources["classify"] = { ok: false, items: 0, error: msg };
      logIngest(db, { source: "classify", items: 0, ok: false, error: msg, durationMs: Date.now() - t0 });
      await trackFailure(db, "classify", false, msg);
    }
  }

  /* ---------- 5. 叙事热度与生命周期 ---------- */
  {
    const t0 = Date.now();
    try {
      const h = computeAndStoreHeat(db, now);
      stats.sources["heat"] = { ok: true, items: h.narratives };
      logIngest(db, {
        source: "heat",
        items: h.narratives,
        ok: true,
        durationMs: Date.now() - t0,
      });
      await trackFailure(db, "heat", true);
    } catch (e) {
      const msg = String(e).slice(0, 300);
      stats.sources["heat"] = { ok: false, items: 0, error: msg };
      logIngest(db, { source: "heat", items: 0, ok: false, error: msg, durationMs: Date.now() - t0 });
      await trackFailure(db, "heat", false, msg);
    }
  }

  /* ---------- 6. 过期快照清理（每 24h 一次；先把 15 分钟粒度聚合为日线） ---------- */
  {
    const last = Number(kvGet(db, "last_cleanup") ?? "0");
    if (now - last > 24 * 3600) {
      const aggregated = aggregateTokenDaily(db);
      const deleted = db
        .prepare("DELETE FROM token_snapshots WHERE ts < ?")
        .run(now - SNAPSHOT_RETENTION_SEC).changes;
      kvSet(db, "last_cleanup", String(now));
      logIngest(db, { source: "cleanup", items: aggregated + deleted, ok: true });
    }
  }

  stats.durationMs = Date.now() - started;
  return stats;
}
