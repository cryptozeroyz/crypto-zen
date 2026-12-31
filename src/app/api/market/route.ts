/**
 * api/market/route.ts —— 行情/图片统一代理
 *
 * 为什么需要：CoinGecko 与 DexScreener 的域名在国内访问不稳定，
 * 访客浏览器直连会失败。改成走本站代理：浏览器 → cryptozen.fun（首尔服务器）→ 上游。
 *
 * 一个路由多种用途（行情 / 代币 / 新闻等共用一个入口，统一缓存与限流）：
 *   GET /api/market?type=ticker        → CoinGecko 行情（BTC/ETH/SOL），缓存 60s
 *   GET /api/market?type=token&ca=…    → DexScreener 代币数据，缓存 120s
 *   GET /api/market?type=img&url=…     → 任意代币图片代理（含 IPFS/CDN），缓存 7 天
 *
 * 缓存：服务端 fetch 走 Next 数据缓存（revalidate），全体访客共享，
 * 上游只看到服务器 IP 的少量请求，不会被限流。
 */

import { NextResponse } from "next/server";
import { fetchCoinData, fetchWatchlistWithData } from "@/lib/watchlist";
import { getAllPosts } from "@/lib/posts";
import { getJournal } from "@/lib/journal";
import { fetchGeckoOhlcv, fetchGeckoOhlcvCandles, fetchGeckoOhlcvSeries, fetchGeckoSpark } from "@/lib/gecko";
import { RateLimiter } from "@/lib/rate-limit";
import { renderShareSvg, SHARE_SIZE } from "@/lib/share-template";
import { readCallRecordsCached } from "@/lib/calls-store";
import { getTr } from "@/components/dashboard/tr";
import { callThesis } from "@/lib/calls-text";
import { Resvg } from "@resvg/resvg-js";
import { createInquiry, syncPendingInquiries } from "@/lib/inquiry-store";

export const revalidate = 60;

/** DexScreener chainId → GeckTerminal network 名（K 线用） */
/** GeckTerminal OHLCV → 收盘价数组（时间正序）。免费无密钥，覆盖新 Meme。 */

/* ---------------- 方程式新闻 MCP 客户端 ----------------
 * api.eqn.news 的 JSON REST 被 Cloudflare 拦，但 /public/mcp 对服务器开放。
 * MCP 是 JSON-RPC over HTTP：initialize → notifications/initialized → tools/call。
 * 每次请求新建会话（无状态、简单可靠）；路由层有 60s 响应缓存兜底。
 */

const EQN_MCP_URL = "https://api.eqn.news/public/mcp";

export interface EqnMcpItem {
  no: number;
  time: string;
  channels: string[];
  source: string;
  zh: string;
  en: string;
  coins: string[];
  url: string;
  source_url?: string;
}

async function eqnListNews(opts: {
  channel: string;
  coin?: string | null;
  query?: string | null;
  limit?: number;
}): Promise<{ items: EqnMcpItem[] }> {
  let sid: string | null = null;
  async function rpc(method: string, params: unknown, id: number) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (sid) headers["Mcp-Session-Id"] = sid;
    const res = await fetch(EQN_MCP_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    });
    if (!sid) sid = res.headers.get("mcp-session-id");
    const text = await res.text();
    const line = text.split("\n").find((l) => l.startsWith("data: "));
    return JSON.parse(line ? line.slice(6) : text);
  }
  await rpc(
    "initialize",
    {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "cryptozen", version: "1" },
    },
    1
  );
  try {
    await rpc("notifications/initialized", {}, 2); // 202 无响应体，容错
  } catch {
    /* 忽略 */
  }
  const r = await rpc(
    "tools/call",
    {
      name: "list_news",
      arguments: {
        channel: opts.channel,
        coin: opts.coin ?? null,
        query: opts.query ?? null,
        limit: Math.min(Math.max(opts.limit ?? 30, 1), 50),
      },
    },
    3
  );
  const txt = r?.result?.content?.[0]?.text;
  if (!txt) return { items: [] };
  try {
    return JSON.parse(txt) as { items: EqnMcpItem[] };
  } catch {
    return { items: [] };
  }
}

/** 15 个频道 key 白名单（与 MCP schema 的 enum 一致） */
const EQN_CHANNELS = new Set([
  "all",
  "main",
  "tradfi",
  "binance",
  "korea",
  "pricechange",
  "oi",
  "major",
  "tier2",
  "tier3",
  "alpha",
  "cz",
  "earn",
  "hl",
  "tfmoves",
]);

const TICKER_IDS = "bitcoin,ethereum,solana";

const TICKER_URL =
  "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=" +
  TICKER_IDS +
  "&price_change_percentage=24h";

/** 公开读取限流：每 IP 60 桶、每秒回 1（本地开发不限制） */
const publicLimiter = new RateLimiter(60, 1);
const inquiryLimiter = new RateLimiter(5, 1);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");

  /* ---------- 公开读取限流（后台/admin 接口另行鉴权，不在此处） ---------- */
  if (process.env.NODE_ENV === "production") {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      req.headers.get("x-real-ip") ??
      "unknown";
    const retryAfter = publicLimiter.check(ip);
    if (retryAfter !== null) {
      return NextResponse.json(
        { error: "rate limited" },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
  }

  /* ---------- 行情代理 ---------- */
  if (type === "ticker") {
    try {
      const res = await fetch(TICKER_URL, { next: { revalidate: 60 } });
      if (!res.ok) return NextResponse.json([], { status: 502 });
      const json = await res.json();
      return NextResponse.json(json, {
        headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=30" },
      });
    } catch {
      return NextResponse.json([], { status: 502 });
    }
  }

  /* ---------- DexScreener 代币数据代理 ---------- */
  if (type === "token") {
    const ca = searchParams.get("ca");
    if (!ca || !/^[0-9a-zA-Z]{20,80}$/.test(ca))
      return NextResponse.json({ error: "bad ca" }, { status: 400 });
    try {
      const res = await fetch(
        `https://api.dexscreener.com/latest/dex/tokens/${ca}`,
        { next: { revalidate: 120 } }
      );
      if (!res.ok) return NextResponse.json(null, { status: 502 });
      const json = await res.json();
      return NextResponse.json(json, {
        headers: { "Cache-Control": "s-maxage=120, stale-while-revalidate=60" },
      });
    } catch {
      return NextResponse.json(null, { status: 502 });
    }
  }

  /* ---------- 看板聚合数据：关注列表 + 行情 + 7D 走势 + Why 标签 + 关联研报 ---------- */
  if (type === "watchlist") {
    try {
      const localeParam = searchParams.get("locale");
      const locale = localeParam === "en" ? "en" : "zh";
      const { coins, tags } = await fetchWatchlistWithData();
      const journal = getJournal();
      const posts = getAllPosts(locale).map((p) => ({
        slug: p.slug,
        title: p.title,
        date: p.date,
        tokens: p.tokens ?? [],
      }));
      const enriched = await Promise.all(
        coins.map(async (c) => {
          let spark: number[] | null = null;
          if (c.data?.pairAddress) {
            spark = await fetchGeckoSpark(c.data.chainId, c.data.pairAddress).catch(
              () => null
            );
          }
          /* 关联研报：frontmatter tokens 含该币 symbol（不区分大小写）或 CA */
          const related = posts
            .filter((p) =>
              p.tokens.some((tk) => {
                const s = tk.trim().toLowerCase();
                return (
                  s.length > 0 &&
                  (s === (c.symbol ?? "").toLowerCase() ||
                    s === c.address.toLowerCase())
                );
              })
            )
            .map((p) => ({ slug: p.slug, title: p.title, date: p.date }));
          const relatedJournal = journal
            .filter((j) =>
              j.tokens.some((tk) => {
                const s = tk.trim().toLowerCase();
                return (
                  s.length > 0 &&
                  (s === (c.symbol ?? "").toLowerCase() ||
                    s === c.address.toLowerCase())
                );
              })
            )
            .map((j) => ({
              id: j.id,
              date: j.date,
              title: j.title,
              body: j.body,
              tags: j.tags,
            }));
          return { ...c, spark, posts: related, journal: relatedJournal };
        })
      );
      return NextResponse.json(
        { updatedAt: Date.now(), coins: enriched, tags },
        { headers: { "Cache-Control": "s-maxage=120, stale-while-revalidate=60" } }
      );
    } catch {
      return NextResponse.json({ coins: [], tags: [] }, { status: 502 });
    }
  }

  /* ---------- 成绩单统计：叙事胜率 / 分链准确度 / 7D·30D 持有期表现 ---------- */
  if (type === "grade") {
    try {
      const { coins } = await fetchWatchlistWithData();
      const withSince = coins
        .map((c) => {
          let cur = c.data?.priceUsd;
          const last = c.events[c.events.length - 1];
          if (last && (last.type === "close_position" || last.type === "unfollow") && typeof last.price === "number") {
            cur = last.price;
          }
          return {
            c,
            since: cur && c.followPrice ? (cur / c.followPrice - 1) * 100 : null,
          };
        })
        .filter((x): x is { c: (typeof coins)[number]; since: number } => x.since !== null);

      /* 叙事胜率：按 why 标签分组（一个币的多个标签各计一次） */
      const tagMap = new Map<string, number[]>();
      for (const { c, since } of withSince) {
        for (const w of c.why ?? []) {
          if (!tagMap.has(w)) tagMap.set(w, []);
          tagMap.get(w)!.push(since);
        }
      }
      const narratives = [...tagMap.entries()].map(([id, arr]) => ({
        id,
        count: arr.length,
        avg: arr.reduce((a, b) => a + b, 0) / arr.length,
        winRate: (arr.filter((v) => v > 0).length / arr.length) * 100,
      }));

      /* 分链准确度 */
      const chainMap = new Map<string, number[]>();
      for (const { c, since } of withSince) {
        const ch = c.chain || c.data?.chainId || "unknown";
        if (!chainMap.has(ch)) chainMap.set(ch, []);
        chainMap.get(ch)!.push(since);
      }
      const chains = [...chainMap.entries()].map(([id, arr]) => ({
        id,
        count: arr.length,
        avg: arr.reduce((a, b) => a + b, 0) / arr.length,
        winRate: (arr.filter((v) => v > 0).length / arr.length) * 100,
      }));

      /* 持有期表现：从日线 OHLCV 查关注日 +7/+30 的价格 */
      const windows = { d7: [] as number[], d30: [] as number[] };
      await Promise.all(
        withSince.map(async ({ c, since }) => {
          const pair = c.data?.pairAddress;
          const chain = c.data?.chainId;
          if (!pair || !chain || !c.addedAt) return;
          const list = await fetchGeckoOhlcv(chain, pair, "ALL").catch(() => []);
          if (list.length < 2) {
            windows.d7.push(since);
            return;
          }
          /* closes 为最近 90 天日线（时间正序）；关注日+N 的收盘索引： */
          const closes = list;
          const startTs = new Date(c.addedAt).getTime();
          const step = 86_400_000; // day 聚合 ≈ 每日一根
          for (const [key, days] of [["d7", 7], ["d30", 30]] as const) {
            const i = closes.length - 1 - Math.floor((Date.now() - (startTs + days * step)) / step);
            if (i >= 0 && i < closes.length && closes[i] > 0 && c.followPrice) {
              windows[key].push((closes[i] / c.followPrice - 1) * 100);
            }
          }
        })
      );
      const win = (arr: number[]) =>
        arr.length
          ? {
              avg: arr.reduce((a, b) => a + b, 0) / arr.length,
              winRate: (arr.filter((v) => v > 0).length / arr.length) * 100,
              count: arr.length,
            }
          : null;

      return NextResponse.json(
        {
          total: withSince.length,
          winRate:
            withSince.length > 0
              ? (withSince.filter((x) => x.since > 0).length / withSince.length) * 100
              : null,
          avgSince:
            withSince.length > 0
              ? withSince.reduce((a, x) => a + x.since, 0) / withSince.length
              : null,
          narratives,
          chains,
          d7: win(windows.d7),
          d30: win(windows.d30),
        },
        { headers: { "Cache-Control": "s-maxage=600, stale-while-revalidate=300" } }
      );
    } catch {
      return NextResponse.json({ narratives: [], chains: [] }, { status: 502 });
    }
  }

  /* ---------- K 线历史（GeckTerminal OHLCV， DexScreener 无此接口） ---------- */
  if (type === "ohlcv") {
    const chain = searchParams.get("chain") ?? "";
    const pair = searchParams.get("pair") ?? "";
    const range = searchParams.get("range") ?? "7D";
    if (!/^[a-z0-9]{2,20}$/.test(chain) || !/^[0-9a-zA-Z]{20,80}$/.test(pair))
      return NextResponse.json({ error: "bad params" }, { status: 400 });
    try {
      /* withTs=1 时返回完整蜡烛序列（详情页 K 线 + 标点）；默认保持 closes 兼容旧客户端 */
      if (searchParams.get("withTs") === "1") {
        const candles = await fetchGeckoOhlcvCandles(chain, pair, range);
        return NextResponse.json(
          { candles },
          { headers: { "Cache-Control": "s-maxage=1800, stale-while-revalidate=900" } }
        );
      }
      const closes = await fetchGeckoOhlcv(chain, pair, range);
      return NextResponse.json(
        { closes },
        { headers: { "Cache-Control": "s-maxage=1800, stale-while-revalidate=900" } }
      );
    } catch {
      return NextResponse.json({ closes: [] }, { status: 502 });
    }
  }

  /* ---------- Track Record 分享卡 PNG（1080×1350，含实时价） ---------- */
  if (type === "share") {
    const id = searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "bad id" }, { status: 400 });
    try {
      const records = await readCallRecordsCached();
      const record = records.find((r) => r.call.id === id);
      if (!record) return NextResponse.json({ error: "not found" }, { status: 404 });
      const { call, outcome } = record;
      const locale = searchParams.get("locale") === "en" ? "en" : "zh";
      const tr = getTr(locale);

      const data = await fetchCoinData(call.contractAddress, {
        pairAddress: call.pairAddress,
      }).catch(() => null);

      const priceNow = outcome ? outcome.priceAtClose : (data?.priceUsd || call.priceAtCall);
      const changePct = outcome
        ? outcome.returnAtClose
        : (priceNow / call.priceAtCall - 1) * 100;
      const calledAt = call.calledAt.slice(0, 16).replace("T", " ");
      const historical = call.isHistorical ? tr.historical : undefined;

      const svg = await renderShareSvg({
        tokenName: call.tokenName,
        symbol: call.symbol,
        chain: call.chain,
        stance: call.stance,
        stanceLabel: tr[`stance.${call.stance}` as never] ?? call.stance,
        priceNow,
        changePct,
        calledAt,
        priceAtCall: call.priceAtCall,
        thesis: callThesis(call, locale),
        avatarUrl: data?.imageUrl,
        historicalNote: historical,
        labels: {
          priceNow: tr.share.priceNow,
          sinceCall: tr.performance,
          priceAtCall: tr.atCall,
          thesis: tr.share.thesisLabel,
        },
      });
      const png = new Resvg(svg, { fitTo: { mode: "width", value: SHARE_SIZE.width } })
        .render()
        .asPng();
      return new Response(new Uint8Array(png), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "s-maxage=120, stale-while-revalidate=60",
        },
      });
    } catch (e) {
      console.error("[share] 生成失败:", e);
      return NextResponse.json({ error: "share failed" }, { status: 500 });
    }
  }

  /* ---------- Track Record 批量现价（最多 30 个 CA 一次 DexScreener 请求） ---------- */
  if (type === "prices") {
    const cas = (searchParams.get("cas") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[0-9a-zA-Z]{20,80}$/.test(s))
      .slice(0, 30);
    if (cas.length === 0)
      return NextResponse.json({ prices: {} }, { status: 400 });
    try {
      const pick = (pairs: Array<Record<string, unknown>>, ca: string) => {
        const own = pairs.filter(
          (p) => String((p?.baseToken as { address?: string })?.address ?? "").toLowerCase() === ca.toLowerCase()
        );
        /* 按流动性选主池（死池价格可能陈旧失真），与详情页 fetchCoinData 口径一致 */
        const best = [...own].sort((a, b) => {
          const la = Number((a.liquidity as { usd?: number })?.usd ?? 0);
          const lb = Number((b.liquidity as { usd?: number })?.usd ?? 0);
          if (la !== lb) return lb - la;
          return Number(b.marketCap ?? b.fdv ?? 0) - Number(a.marketCap ?? a.fdv ?? 0);
        })[0];
        if (!best || !best.priceUsd) return null;
        return {
          priceUsd: Number(best.priceUsd),
          mcap: Number((best.marketCap as number) ?? (best.fdv as number) ?? 0),
          change24h: Number((best.priceChange as { h24?: number })?.h24 ?? 0),
          pairAddress: best.pairAddress as string | undefined,
          imageUrl: (best.info as { imageUrl?: string })?.imageUrl ?? undefined,
        };
      };
      const res = await fetch(
        `https://api.dexscreener.com/latest/dex/tokens/${cas.join(",")}`,
        { next: { revalidate: 120 } }
      );
      if (!res.ok) return NextResponse.json({ prices: {} }, { status: 502 });
      const json = await res.json();
      const prices: Record<
        string,
        { priceUsd: number; mcap: number; change24h: number; pairAddress?: string; imageUrl?: string }
      > = {};
      const missing: string[] = [];
      for (const ca of cas) {
        const hit = pick(json?.pairs ?? [], ca);
        if (hit) prices[ca] = hit;
        else missing.push(ca);
      }
      /* 批量接口对个别 CA 偶发返回空：逐个单查兜底（不缓存进 s-maxage 的批量结果） */
      await Promise.all(
        missing.slice(0, 8).map(async (ca) => {
          try {
            const r = await fetch(
              `https://api.dexscreener.com/latest/dex/tokens/${ca}`,
              { next: { revalidate: 120 } }
            );
            if (!r.ok) return;
            const j = await r.json();
            const hit = pick(j?.pairs ?? [], ca);
            if (hit) prices[ca] = hit;
          } catch {
            /* 单查也失败就留空 */
          }
        })
      );
      return NextResponse.json(
        { prices },
        { headers: { "Cache-Control": "s-maxage=120, stale-while-revalidate=60" } }
      );
    } catch {
      return NextResponse.json({ prices: {} }, { status: 502 });
    }
  }

  /* ---------- 图片代理（支持 IPFS http 网关等） ---------- */
  if (type === "img") {
    const url = searchParams.get("url");
    if (!url || !/^https:\/\//.test(url))
      return NextResponse.json({ error: "bad url" }, { status: 400 });
    // 仅放行已知的图片域名，防止被当成任意代理滥用
    const ALLOWED = [
      "cdn.dexscreener.com",
      "dd.dexscreener.com",
      "api.dexscreener.com",
      "ipfs.io",
      "gateway.pinata.cloud",
      "cloudflare-ipfs.com",
      "assets.coingecko.com",
      "coin-images.coingecko.com",
      "static.coingecko.com",
      "pbs.twimg.com",
      "imagedelivery.net",
    ];
    let host: string;
    try {
      host = new URL(url).hostname;
    } catch {
      return NextResponse.json({ error: "bad url" }, { status: 400 });
    }
    if (!ALLOWED.some((d) => host === d || host.endsWith(`.${d}`)))
      return NextResponse.json({ error: "host not allowed" }, { status: 403 });
    try {
      const res = await fetch(url, { next: { revalidate: 604800 } });
      if (!res.ok || !res.body)
        return NextResponse.json({ error: "upstream" }, { status: 502 });
      const ct = res.headers.get("content-type") ?? "image/png";
      return new NextResponse(res.body, {
        headers: {
          "Content-Type": ct.startsWith("image/") ? ct : "image/png",
          "Cache-Control": "public, s-maxage=604800, max-age=86400",
        },
      });
    } catch {
      return NextResponse.json({ error: "fetch failed" }, { status: 502 });
    }
  }

  /* ---------- 方程式新闻（MCP 代理，15 频道 + 关键词/币种搜索） ---------- */
  if (type === "eqn") {
    const channel = searchParams.get("channel") ?? "all";
    if (!EQN_CHANNELS.has(channel))
      return NextResponse.json({ error: "bad channel" }, { status: 400 });
    const coinRaw = searchParams.get("coin");
    const coin = coinRaw && /^[A-Za-z0-9]{2,12}$/.test(coinRaw) ? coinRaw.toUpperCase() : null;
    const qRaw = searchParams.get("q");
    const query = qRaw && qRaw.trim().length >= 1 ? qRaw.trim().slice(0, 40) : null;
    const limit = Number(searchParams.get("limit") ?? 30);
    try {
      const data = await eqnListNews({ channel, coin, query, limit });
      return NextResponse.json(data, {
        headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=30" },
      });
    } catch {
      return NextResponse.json({ items: [] }, { status: 502 });
    }
  }

  return NextResponse.json({ error: "unknown type" }, { status: 400 });
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("type") !== "inquiry") {
    return NextResponse.json({ ok: false, message: "unsupported type" }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  const retryAfter = inquiryLimiter.check(ip);
  if (retryAfter !== null) {
    return NextResponse.json({ ok: false, message: "提交过于频繁，请稍后重试" }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
  }

  try {
    const body = await req.json();
    const result = await createInquiry(body);
    const sync = result.duplicate ? null : await syncPendingInquiries();
    return NextResponse.json({ ok: true, id: result.inquiry.id, duplicate: result.duplicate, sync });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message.slice(0, 240) : "提交失败" },
      { status: 400 },
    );
  }
}
