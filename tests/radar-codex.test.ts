/**
 * codex.ts（Codex/defined.fi 兜底源）单元测试
 * 覆盖：无 Key 静默 / 链映射过滤 / 25 分批 / 月度预算硬顶 / GraphQL 错误抛出
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { createRadarDb, kvSet } from "@/lib/radar/db";
import { getTokenPrices, codexBudgetLeft, codexSupports } from "@/lib/radar/codex";

function mockOk(rows: unknown[]) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ data: { getTokenPrices: rows } }),
  } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.CODEX_API_KEY;
});

describe("codex 客户端", () => {
  it("未配置 Key → 安静返回空，不发请求", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const db = createRadarDb(":memory:");
    const out = await getTokenPrices(db, [{ chain: "solana", address: "ABC12345678901234567890" }]);
    expect(out).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it("链映射：solana/bsc/base 支持，robinhood 等跳过", () => {
    expect(codexSupports("solana")).toBe(true);
    expect(codexSupports("bsc")).toBe(true);
    expect(codexSupports("base")).toBe(true);
    expect(codexSupports("robinhood")).toBe(false);
    expect(codexSupports("ethereum")).toBe(false);
  });

  it("不支持的链不发起请求", async () => {
    process.env.CODEX_API_KEY = "k";
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const db = createRadarDb(":memory:");
    const out = await getTokenPrices(db, [{ chain: "robinhood", address: "0xabc1234567890123456789" }]);
    expect(out).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it("超过 25 个自动分批，逐批消耗预算", async () => {
    process.env.CODEX_API_KEY = "k";
    const spy = vi.fn(async (..._args: unknown[]) => mockOk([{ address: "A", networkId: 56, priceUsd: 1, liquidityUsd: "100", timestamp: 1 }]));
    vi.stubGlobal("fetch", spy);
    const db = createRadarDb(":memory:");
    const tokens = Array.from({ length: 60 }, (_, i) => ({ chain: "bsc", address: `0x${String(i).padStart(40, "0")}` }));
    const out = await getTokenPrices(db, tokens);
    expect(spy).toHaveBeenCalledTimes(3); // 25+25+10
    expect(out).toHaveLength(3);
    expect(codexBudgetLeft(db)).toBe(1200 - 3);
    /* 每批 ≤25 */
    for (const call of spy.mock.calls) {
      const body = JSON.parse(String((call[1] as RequestInit).body));
      expect(body.variables.inputs.length).toBeLessThanOrEqual(25);
    }
  });

  it("月度预算硬顶：用完后不再发请求", async () => {
    process.env.CODEX_API_KEY = "k";
    const spy = vi.fn(async () => mockOk([]));
    vi.stubGlobal("fetch", spy);
    const db = createRadarDb(":memory:");
    const key = `codex:req:${new Date().toISOString().slice(0, 7)}`;
    kvSet(db, key, "1200");
    const out = await getTokenPrices(db, [{ chain: "bsc", address: "0xabc1234567890123456789" }]);
    expect(out).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it("GraphQL errors 抛出（调用方降级）", async () => {
    process.env.CODEX_API_KEY = "k";
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ errors: [{ message: "bad key" }] }),
    })));
    const db = createRadarDb(":memory:");
    await expect(getTokenPrices(db, [{ chain: "bsc", address: "0xabc1234567890123456789" }])).rejects.toThrow("bad key");
  });

  it("liquidityUsd 字符串数字转型，非法置 null", async () => {
    process.env.CODEX_API_KEY = "k";
    vi.stubGlobal("fetch", vi.fn(async () => mockOk([
      { address: "A", networkId: 56, priceUsd: 0.5, liquidityUsd: "85152218", timestamp: 123 },
      { address: "B", networkId: 56, priceUsd: null, liquidityUsd: "oops", timestamp: null },
    ])));
    const db = createRadarDb(":memory:");
    const out = await getTokenPrices(db, [{ chain: "bsc", address: "0xabc1234567890123456789" }]);
    expect(out[0]).toMatchObject({ priceUsd: 0.5, liquidityUsd: 85152218 });
    expect(out[1]).toMatchObject({ priceUsd: null, liquidityUsd: null });
  });
});
