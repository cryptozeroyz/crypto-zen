/** gecko.ts —— GeckTerminal OHLCV（K线/走势）共享客户端 */

const GECKO_NET: Record<string, string> = {
  solana: "solana",
  ethereum: "eth",
  bsc: "bsc",
  base: "base",
  arbitrum: "arbitrum",
  polygon: "polygon_pos",
  avalanche: "avax",
  blast: "blast",
  /* 新链补充（DexScreener chainId → GeckoTerminal network id） */
  robinhood: "robinhood",
  abstract: "abstract",
  berachain: "berachain",
  sonic: "sonic",
  linea: "linea",
  scroll: "scroll",
  mantle: "mantle",
  cronos: "cronos",
  sei: "sei",
  hyperevm: "hyperevm",
};

export async function fetchGeckoOhlcv(
  chainId: string,
  pair: string,
  range: string
): Promise<number[]> {
  const net = GECKO_NET[chainId];
  if (!net) return [];
  const conf: Record<string, [string, number, number]> = {
    "24H": ["hour", 1, 24],
    "7D": ["hour", 4, 42],
    "30D": ["day", 1, 30],
    "ALL": ["day", 1, 90],
  };
  const [tf, agg, limit] = conf[range] ?? conf["7D"];
  const res = await fetch(
    `https://api.geckoterminal.com/api/v2/networks/${net}/pools/${pair}/ohlcv/${tf}?aggregate=${agg}&limit=${limit}`,
    { next: { revalidate: 1800 }, headers: { Accept: "application/json" } }
  );
  if (!res.ok) return [];
  const json = await res.json();
  const list = json?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list)) return [];
  return list.map((c: number[]) => Number(c[4])).reverse(); // c = 收盘价，转为时间正序
}

/** 完整蜡烛序列：{t, o, h, l, c}，时间正序（K 线 + 标点用） */
export interface Candle {
  t: number; // unix 秒
  o: number;
  h: number;
  l: number;
  c: number;
  v?: number; // 成交量（USD）
}

export async function fetchGeckoOhlcvCandles(
  chainId: string,
  pair: string,
  range: string
): Promise<Candle[]> {
  const net = GECKO_NET[chainId];
  if (!net) return [];
  const conf: Record<string, [string, number, number]> = {
    "5m": ["minute", 5, 288], // 24 小时
    "15m": ["minute", 15, 192], // 48 小时
    /* GeckoTerminal 不支持 30 分钟聚合（400），用 15m 数据由前端自行合成 30m */
    "30m": ["minute", 15, 192], // 48 小时（合成后 96 根 30m）
    "24H": ["hour", 1, 24],
    "7D": ["hour", 4, 42],
    "30D": ["day", 1, 30],
    "ALL": ["day", 1, 90],
  };
  const [tf, agg, limit] = conf[range] ?? conf["7D"];
  const res = await fetch(
    `https://api.geckoterminal.com/api/v2/networks/${net}/pools/${pair}/ohlcv/${tf}?aggregate=${agg}&limit=${limit}`,
    { next: { revalidate: range === "5m" ? 120 : 1800 }, headers: { Accept: "application/json" } }
  );
  if (!res.ok) return [];
  const json = await res.json();
  const list = json?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list)) return [];
  return list
    .map(
      (c: number[]) =>
        ({
          t: Number(c[0]),
          o: Number(c[1]),
          h: Number(c[2]),
          l: Number(c[3]),
          c: Number(c[4]),
          v: Number(c[5]) || 0,
        }) as Candle
    )
    .reverse();
}

/** 带时间戳的收盘序列：[[unix秒, 收盘价], ...]，时间正序 */
export async function fetchGeckoOhlcvSeries(
  chainId: string,
  pair: string,
  range: string
): Promise<Array<[number, number]>> {
  const candles = await fetchGeckoOhlcvCandles(chainId, pair, range);
  return candles.map((c) => [c.t, c.c] as [number, number]);
}

export const fetchGeckoSpark = (chainId: string, pair: string) =>
  fetchGeckoOhlcv(chainId, pair, "7D");

export interface GeckoWindowResult {
  candles: Candle[];
  /** 最后一次 HTTP 状态码（0 = 网络错误或参数非法）；用于区分「限流」与「池子没数据」 */
  status: number;
  /** 成功取到的页数 */
  pages: number;
}

/**
 * 指定时间窗的日线蜡烛（before_timestamp 分页），时间正序、按时间戳去重。
 *
 * 为什么不用 ALL（最近 90 根）：复盘要的是「判断 → 复盘」这段窗口，
 * 判断早于 90 天前时 ALL 覆盖不到；这里从窗口末端往回翻页，直到覆盖窗口起点。
 * 网络名：优先查 GECKO_NET；未收录的链按 DexScreener chainId 原样尝试
 * （elysium / robinhood 等上游已支持），仍不可用时返回空数组。
 *
 * 429 / 5xx 退避重试（免费额度约 30 次/分钟），404 等确定性错误不重试；
 * 失败原因放在 status 里，静默吞掉会让「限流」和「池子已下架」看起来一样。
 */
export async function fetchGeckoDailyCandlesWindowDetailed(
  chainId: string,
  pair: string,
  fromSec: number,
  toSec: number,
  maxPages = 4
): Promise<GeckoWindowResult> {
  const net = GECKO_NET[chainId] ?? chainId;
  if (!/^[a-z0-9_-]{2,40}$/.test(net) || !/^[0-9a-zA-Z]{20,80}$/.test(pair)) {
    return { candles: [], status: 0, pages: 0 };
  }
  const LIMIT = 200;
  const byTs = new Map<number, Candle>();
  let before = Math.floor(toSec) + 86_400;
  let status = 0;
  let pages = 0;
  for (let page = 0; page < maxPages; page++) {
    let list: unknown;
    let ok = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(
          `https://api.geckoterminal.com/api/v2/networks/${net}/pools/${pair}/ohlcv/day?aggregate=1&limit=${LIMIT}&before_timestamp=${before}`,
          { next: { revalidate: 1800 }, headers: { Accept: "application/json" } }
        );
        status = res.status;
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
          continue;
        }
        if (!res.ok) break; // 404 等确定性错误：不重试
        const json = await res.json();
        list = json?.data?.attributes?.ohlcv_list;
        ok = true;
        break;
      } catch {
        status = 0;
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
    if (!ok) break;
    pages++;
    if (!Array.isArray(list) || list.length === 0) break;
    let earliest = Number.POSITIVE_INFINITY;
    for (const c of list as number[][]) {
      const t = Number(c[0]);
      if (!Number.isFinite(t)) continue;
      earliest = Math.min(earliest, t);
      byTs.set(t, {
        t,
        o: Number(c[1]),
        h: Number(c[2]),
        l: Number(c[3]),
        c: Number(c[4]),
        v: Number(c[5]) || 0,
      });
    }
    if (!Number.isFinite(earliest)) break;
    if (earliest <= fromSec - 86_400 || list.length < LIMIT) break;
    before = earliest - 1; // 上游含 before_timestamp 当根蜡烛，减 1 秒避免重复翻到同一页
  }
  return { candles: [...byTs.values()].sort((a, b) => a.t - b.t), status, pages };
}

/** 同上，只要蜡烛序列 */
export async function fetchGeckoDailyCandlesWindow(
  chainId: string,
  pair: string,
  fromSec: number,
  toSec: number,
  maxPages = 4
): Promise<Candle[]> {
  return (await fetchGeckoDailyCandlesWindowDetailed(chainId, pair, fromSec, toSec, maxPages)).candles;
}


