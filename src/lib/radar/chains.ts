/**
 * chains.ts —— MemeRadar 支持的链白名单（创始人决定：暂只做这四条）
 * 采集、分类、热度、公开页展示、AI facts 全部走这一个口径。
 * 注意：'robinhood' 是 DexScreener 的 chainId。
 */

export const SUPPORTED_CHAINS = ["solana", "robinhood", "bsc", "base"] as const;

export type SupportedChain = (typeof SUPPORTED_CHAINS)[number];

export function isSupportedChain(chain: string): chain is SupportedChain {
  return (SUPPORTED_CHAINS as readonly string[]).includes(chain);
}

/** SQL 片段：t.chain IN (...)（调用方自行拼接参数或信任白名单常量内联） */
export const SUPPORTED_CHAINS_SQL = SUPPORTED_CHAINS.map((c) => `'${c}'`).join(", ");
