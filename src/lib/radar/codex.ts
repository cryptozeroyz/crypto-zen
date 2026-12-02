/**
 * codex.ts —— Codex（defined.fi）数据客户端：免费额度内的兜底与补盲源
 * 接入依据：https://docs.codex.io（2026-12-02 核实）
 * - GraphQL：https://graph.codex.io/graphql，Header: Authorization: <API_KEY>
 * - 免费档 10,000 compute units/月（$1 一次性开通）；getTokenPrices 每批最多 25 个
 * - 预算护栏：按请求数保守折算（每次请求按 5 CU 估），月预算硬顶 1,200 次（≈6,000 CU），
 *   超限自动停用当月调用（主源 DexScreener 不受影响）
 * - 未配置 CODEX_API_KEY 时全部安静跳过
 */

import type Database from "better-sqlite3";
import { kvGet, kvSet } from "./db";

const CODEX_URL = "https://graph.codex.io/graphql";
const MONTHLY_REQUEST_CAP = 1200; // ≈6,000 CU（按 5 CU/次保守估），免费档 10k CU 内留足余量
const BATCH = 25; // getTokenPrices 单批上限（超出会被静默截断，文档明示）

/** DexScreener chainId → Codex networkId（robinhood 链 Codex 暂未收录，返回 null 跳过） */
const NETWORK_ID: Record<string, number> = {
  solana: 1399811149,
  bsc: 56,
  base: 8453,
};

export function codexConfigured(): boolean {
  return Boolean(process.env.CODEX_API_KEY);
}

export function codexSupports(chain: string): boolean {
  return chain in NETWORK_ID;
}

function monthKey(): string {
  return `codex:req:${new Date().toISOString().slice(0, 7)}`;
}

export function codexBudgetLeft(db: Database.Database): number {
  const used = Number(kvGet(db, monthKey()) ?? "0");
  return Math.max(0, MONTHLY_REQUEST_CAP - used);
}

function consumeBudget(db: Database.Database, n: number): void {
  kvSet(db, monthKey(), String(Number(kvGet(db, monthKey()) ?? "0") + n));
}

export interface CodexPrice {
  address: string;
  networkId: number;
  priceUsd: number | null;
  liquidityUsd: number | null;
  timestamp: number | null;
}

/** 批量取价（内部按 25 分批 + 预算护栏；失败抛错由调用方降级处理） */
export async function getTokenPrices(
  db: Database.Database,
  tokens: Array<{ chain: string; address: string }>
): Promise<CodexPrice[]> {
  if (!codexConfigured()) return [];
  const inputs = tokens
    .filter((t) => codexSupports(t.chain))
    .map((t) => ({ address: t.address, networkId: NETWORK_ID[t.chain] }));
  if (!inputs.length) return [];

  const out: CodexPrice[] = [];
  for (let i = 0; i < inputs.length; i += BATCH) {
    if (codexBudgetLeft(db) <= 0) break;
    const batch = inputs.slice(i, i + BATCH);
    const res = await fetch(CODEX_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: process.env.CODEX_API_KEY!,
      },
      body: JSON.stringify({
        query: `query($inputs:[GetPriceInput!]){ getTokenPrices(inputs:$inputs){ address networkId priceUsd liquidityUsd timestamp } }`,
        variables: { inputs: batch },
      }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    consumeBudget(db, 1);
    if (!res.ok) throw new Error(`Codex HTTP ${res.status}`);
    const json = await res.json();
    if (json?.errors?.length) throw new Error(`Codex GraphQL: ${String(json.errors[0]?.message).slice(0, 150)}`);
    const rows = (json?.data?.getTokenPrices ?? []) as Array<{
      address: string; networkId: number; priceUsd: number | null;
      liquidityUsd: string | number | null; timestamp: number | null;
    }>;
    for (const r of rows) {
      out.push({
        address: r.address,
        networkId: r.networkId,
        priceUsd: typeof r.priceUsd === "number" && Number.isFinite(r.priceUsd) ? r.priceUsd : null,
        liquidityUsd: r.liquidityUsd != null && Number.isFinite(Number(r.liquidityUsd)) ? Number(r.liquidityUsd) : null,
        timestamp: typeof r.timestamp === "number" ? r.timestamp : null,
      });
    }
  }
  return out;
}
