/**
 * radar 阶段 1（数据底座）单元测试
 * 覆盖：迁移幂等 / kv / 采集日志 / 外部数据清洗 / 主池选择 / cron 鉴权
 */
import { describe, it, expect } from "vitest";
import { createRadarDb, kvGet, kvSet, logIngest, recentIngestLogs, lastOkIngestAt } from "@/lib/radar/db";
import {
  sanitizeText,
  sanitizeImageUrl,
  normalizeAddress,
  pickBestPair,
  splitGeckoId,
  dexPairSchema,
  type DexPair,
} from "@/lib/radar/schema";
import { isLocalRequest, bearerOk } from "@/lib/radar/cronAuth";

/* ---------------- 迁移与 kv ---------------- */

describe("migrations", () => {
  it("建出全部表且幂等", () => {
    const db = createRadarDb(":memory:");
    const tables = (
      db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as {
        name: string;
      }[]
    ).map((r) => r.name);
    for (const t of [
      "narratives", "tokens", "narrative_tokens", "token_snapshots", "token_daily",
      "narrative_heat_snapshots", "lifecycle_events", "ai_contents", "users",
      "watchlist", "push_log", "ingest_log", "radar_kv",
    ]) {
      expect(tables).toContain(t);
    }
    expect(db.pragma("user_version", { simple: true })).toBe(5);
    db.close();
  });

  it("kv 读写与覆盖", () => {
    const db = createRadarDb(":memory:");
    expect(kvGet(db, "x")).toBeNull();
    kvSet(db, "x", "1");
    kvSet(db, "x", "2");
    expect(kvGet(db, "x")).toBe("2");
    db.close();
  });

  it("采集日志写入与最近成功时间", () => {
    const db = createRadarDb(":memory:");
    expect(lastOkIngestAt(db)).toBeNull();
    logIngest(db, { source: "dex-feeds", items: 10, ok: true, durationMs: 500 });
    logIngest(db, { source: "dex-quotes", items: 0, ok: false, error: "boom" });
    const logs = recentIngestLogs(db, 10);
    expect(logs).toHaveLength(2);
    expect(logs[0].source).toBe("dex-quotes"); // 倒序
    expect(logs[1].ok).toBe(1);
    expect(lastOkIngestAt(db)).toBeGreaterThan(0);
    db.close();
  });
});

/* ---------------- 字符串与 URL 清洗 ---------------- */

describe("sanitizeText", () => {
  it("剥离 RTL 覆盖符与控制字符", () => {
    expect(sanitizeText("ab‮cd")).toBe("abcd");
    expect(sanitizeText("ab")).toBe("ab");
    expect(sanitizeText("a​b﻿")).toBe("ab");
  });
  it("截断长度", () => {
    expect(sanitizeText("x".repeat(300), 100)).toHaveLength(100);
  });
  it("非字符串返回空", () => {
    expect(sanitizeText(123)).toBe("");
  });
});

describe("normalizeAddress / sanitizeImageUrl", () => {
  it("EVM 小写、Solana 原样", () => {
    expect(normalizeAddress("0xABCdef1234567890abcdEF1234567890AbCdEf12")).toBe(
      "0xabcdef1234567890abcdef1234567890abcdef12"
    );
    expect(normalizeAddress("2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM")).toBe(
      "2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM"
    );
  });
  it("图片 URL 仅白名单域", () => {
    expect(sanitizeImageUrl("https://cdn.dexscreener.com/cms/images/x.png")).toContain("dexscreener");
    expect(sanitizeImageUrl("https://evil.com/x.png")).toBeNull();
    expect(sanitizeImageUrl("http://cdn.dexscreener.com/x.png")).toBeNull();
    expect(sanitizeImageUrl("not a url")).toBeNull();
  });
});

/* ---------------- 主池选择（corpus 死池案例回归） ---------------- */

function mkPair(over: Partial<DexPair> & { liq?: number | null }): DexPair {
  return {
    chainId: "elysium",
    pairAddress: "0xpair" + Math.random().toString(16).slice(2, 10),
    baseToken: { address: "0xtoken", name: "Corpus", symbol: "CORPUS" },
    priceUsd: 0.001,
    marketCap: 100000,
    fdv: 100000,
    liquidity: over.liq === undefined ? { usd: 1000 } : over.liq === null ? null : { usd: over.liq },
    volume: { h24: 100 },
    priceChange: { h24: 1 },
    info: null,
    ...over,
  } as DexPair;
}

describe("pickBestPair", () => {
  const CA = "0xTOKEN";

  it("流动性优先于市值：死池高市值不得胜出", () => {
    const deadPool = mkPair({ liq: null, marketCap: 698040, priceUsd: 0.000698 });
    const livePool = mkPair({ liq: 56047, marketCap: 307051, priceUsd: 0.000307 });
    const best = pickBestPair([deadPool, livePool], CA);
    expect(best?.priceUsd).toBe(0.000307);
  });

  it("按链过滤", () => {
    const a = mkPair({ liq: 100 });
    const b = { ...mkPair({ liq: 999999 }), chainId: "solana" };
    const best = pickBestPair([a, b], CA, "elysium");
    expect(best?.chainId).toBe("elysium");
  });

  it("非本币的池子被忽略", () => {
    const other = mkPair({ liq: 999999 });
    other.baseToken = { address: "0xother", name: "X", symbol: "X" };
    expect(pickBestPair([other], CA)).toBeNull();
  });
});

describe("splitGeckoId", () => {
  it("拆分网络与地址并小写 EVM", () => {
    expect(splitGeckoId("eth_0xABCdef1234567890abcdEF1234567890AbCdEf12")).toEqual({
      chain: "eth",
      address: "0xabcdef1234567890abcdef1234567890abcdef12",
    });
    expect(splitGeckoId("solana_2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM")?.chain).toBe("solana");
    expect(splitGeckoId("nounderscore")).toBeNull();
  });
});

/* ---------------- DexScreener 数据清洗 ---------------- */

describe("dexPairSchema", () => {
  const base = {
    chainId: "solana",
    pairAddress: "ABC1234567890xyz",
    baseToken: { address: "2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM", name: "T", symbol: "T" },
    priceUsd: "0.5",
    marketCap: 1000,
    fdv: 1000,
    liquidity: { usd: 100 },
    volume: { h24: 10 },
    priceChange: { h24: -5 },
    info: { imageUrl: "https://cdn.dexscreener.com/a.png" },
  };

  it("正常数据通过并转型", () => {
    const r = dexPairSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.priceUsd).toBe(0.5);
      expect(r.data.priceChange?.h24).toBe(-5);
    }
  });

  it("负价格 / 非法链名被拒或置空", () => {
    const bad = dexPairSchema.safeParse({ ...base, priceUsd: "-1" });
    expect(bad.success && bad.data.priceUsd === null).toBe(true);
    const badChain = dexPairSchema.safeParse({ ...base, chainId: "Solana!!" });
    expect(badChain.success).toBe(false);
  });

  it("名称中的欺骗字符被清洗", () => {
    const evil = dexPairSchema.safeParse({
      ...base,
      baseToken: { ...base.baseToken, name: "USD‮C scam" },
    });
    expect(evil.success).toBe(true);
    if (evil.success) expect(evil.data.baseToken.name).toBe("USDC scam");
  });
});

/* ---------------- cron 鉴权 ---------------- */

function h(map: Record<string, string>) {
  return { get: (n: string) => map[n.toLowerCase()] ?? null };
}

describe("isLocalRequest", () => {
  it("无代理头 = 本机直连", () => {
    expect(isLocalRequest(h({}))).toBe(true);
  });
  it("公网 XFF 拒绝", () => {
    expect(isLocalRequest(h({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe(false);
  });
  it("回环 XFF 放行", () => {
    expect(isLocalRequest(h({ "x-forwarded-for": "127.0.0.1" }))).toBe(true);
    expect(isLocalRequest(h({ "x-real-ip": "::1" }))).toBe(true);
  });
});

describe("bearerOk", () => {
  const secret = "s3cret-s3cret-s3cret!";
  it("正确密钥通过", () => {
    expect(bearerOk(h({ authorization: `Bearer ${secret}` }), secret)).toBe(true);
  });
  it("错误/缺失/过短密钥拒绝", () => {
    expect(bearerOk(h({ authorization: "Bearer wrong-wrong-wrong-x" }), secret)).toBe(false);
    expect(bearerOk(h({}), secret)).toBe(false);
    expect(bearerOk(h({ authorization: "Bearer x" }), secret)).toBe(false);
    expect(bearerOk(h({ authorization: `Bearer ${secret}` }), undefined)).toBe(false);
    expect(bearerOk(h({ authorization: "Bearer short" }), "short")).toBe(false); // 配置过短一律拒
  });
});
