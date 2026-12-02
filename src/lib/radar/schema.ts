/**
 * schema.ts —— 外部数据的验证与清洗（Zod + 字符串消毒）
 * 原则：宁可丢弃不可信数据，也不让脏数据进库（SECURITY.md §5）。
 * - 字符串剥离控制字符与 RTL 覆盖符（防界面欺骗）
 * - EVM 地址统一小写；chainId 白名单字符
 * - 数值必须有限且非负；图片 URL 仅允许白名单 CDN 域
 */

import { z } from "zod";

/** 剥离控制字符 / RTL-LTR 覆盖符 / 零宽字符，截断长度 */
export function sanitizeText(input: unknown, maxLen = 100): string {
  if (typeof input !== "string") return "";
  return input
    .replace(
      // eslint-disable-next-line no-control-regex
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‍‎‏‪-‮⁦-⁩﻿]/g,
      ""
    )
    .trim()
    .slice(0, maxLen);
}

/** EVM 地址小写化；Solana 等 base58 地址原样返回 */
export function normalizeAddress(address: string): string {
  return address.startsWith("0x") ? address.toLowerCase() : address;
}

const chainIdSchema = z
  .string()
  .regex(/^[a-z0-9-]{2,32}$/, "chainId 非法");

const addressSchema = z
  .string()
  .min(20)
  .max(80)
  .regex(/^[0-9a-zA-Z]+$/, "地址含非法字符")
  .transform(normalizeAddress);

/** 图片 URL：仅允许白名单域名的 https */
const IMAGE_HOSTS = new Set([
  "cdn.dexscreener.com",
  "coin-images.coingecko.com",
  "assets.coingecko.com",
]);

export function sanitizeImageUrl(input: unknown): string | null {
  if (typeof input !== "string" || !input.startsWith("https://")) return null;
  try {
    const u = new URL(input);
    if (!IMAGE_HOSTS.has(u.hostname)) return null;
    return input.slice(0, 500);
  } catch {
    return null;
  }
}

/** 非负数（容忍字符串数字），非法返回 null */
const nonNegNumber = z
  .union([z.number(), z.string()])
  .transform((v) => Number(v))
  .refine((v) => Number.isFinite(v) && v >= 0)
  .nullable()
  .catch(null);

/** 可正可负的有限数（涨跌幅等），非法返回 null */
const finiteNumber = z
  .union([z.number(), z.string()])
  .transform((v) => Number(v))
  .refine((v) => Number.isFinite(v))
  .nullable()
  .catch(null);

/* ---------- DexScreener ---------- */

/** /latest/dex/tokens 返回的交易对（只取需要的字段） */
export const dexPairSchema = z.object({
  chainId: chainIdSchema,
  dexId: z.string().max(40).optional(),
  pairAddress: z.string().min(10).max(100),
  baseToken: z.object({
    address: addressSchema,
    name: z.string().transform((s) => sanitizeText(s, 100)),
    symbol: z.string().transform((s) => sanitizeText(s, 40)),
  }),
  priceUsd: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v > 0)
    .nullable()
    .catch(null),
  marketCap: nonNegNumber,
  fdv: nonNegNumber,
  liquidity: z.object({ usd: nonNegNumber }).partial().nullable().catch(null),
  volume: z.object({ h24: nonNegNumber }).partial().nullable().catch(null),
  priceChange: z.object({ h24: finiteNumber }).partial().nullable().catch(null),
  info: z
    .object({ imageUrl: z.string().transform(sanitizeImageUrl).nullable().catch(null) })
    .partial()
    .nullable()
    .catch(null),
});
export type DexPair = z.infer<typeof dexPairSchema>;

/** 从某 CA 的全部交易对中选主池：流动性降序，其次市值（死池价格失真，绝不按市值优先）。chain 限定 DexScreener chainId。 */
export function pickBestPair(pairs: DexPair[], ca: string, chain?: string): DexPair | null {
  const norm = normalizeAddress(ca);
  const own = pairs.filter(
    (p) => p.baseToken.address === norm && (!chain || p.chainId === chain)
  );
  if (!own.length) return null;
  return [...own].sort((a, b) => {
    const la = a.liquidity?.usd ?? 0;
    const lb = b.liquidity?.usd ?? 0;
    if (la !== lb) return lb - la;
    return (b.marketCap ?? b.fdv ?? 0) - (a.marketCap ?? a.fdv ?? 0);
  })[0];
}

/** token-profiles / token-boosts 列表项 */
export const dexFeedItemSchema = z.object({
  chainId: chainIdSchema,
  tokenAddress: addressSchema,
  icon: z.string().transform(sanitizeImageUrl).nullable().catch(null),
  totalAmount: nonNegNumber.optional(), // boosts 才有
});
export type DexFeedItem = z.infer<typeof dexFeedItemSchema>;

/* ---------- GeckoTerminal trending pools ---------- */

export const geckoTrendingPoolSchema = z.object({
  id: z.string().max(120), // 形如 "solana_XXXX"
  attributes: z.object({
    address: z.string().max(100),
    name: z.string().transform((s) => sanitizeText(s, 120)),
    base_token_price_usd: z
      .string()
      .transform((v) => Number(v))
      .refine((v) => Number.isFinite(v) && v > 0)
      .nullable()
      .catch(null),
    reserve_in_usd: z
      .string()
      .transform((v) => Number(v))
      .refine((v) => Number.isFinite(v) && v >= 0)
      .nullable()
      .catch(null),
    volume_usd: z
      .object({ h24: z.string().transform(Number).catch(NaN) })
      .partial()
      .nullable()
      .catch(null),
  }),
  relationships: z.object({
    base_token: z.object({
      data: z.object({ id: z.string().max(120) }), // 形如 "solana_ABC..."
    }),
  }),
});
export type GeckoTrendingPool = z.infer<typeof geckoTrendingPoolSchema>;

/** 从 "solana_ABC..." 拆出 chain 与地址（EVM 地址小写化） */
export function splitGeckoId(id: string): { chain: string; address: string } | null {
  const idx = id.indexOf("_");
  if (idx <= 0) return null;
  const chain = id.slice(0, idx);
  const address = id.slice(idx + 1);
  if (!/^[a-z0-9-]{2,32}$/.test(chain)) return null;
  if (!/^[0-9a-zA-Z]{20,80}$/.test(address)) return null;
  return { chain, address: normalizeAddress(address) };
}
