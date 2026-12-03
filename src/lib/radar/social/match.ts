/**
 * social/match.ts —— 确定性叙事匹配引擎（纯函数，可单测）
 * 规则优先级：排除词否决 > 合约地址（最强）> 关键词/别名。
 * 大小写不敏感；CJK 直接子串匹配；英文按词边界匹配（防 "cat" 命中 "category"）。
 * 一个文本可命中多个叙事（PRD 四-2），调用方负责多叙事写入与全局去重。
 */

export interface MatchRule {
  narrativeId: number;
  keywords: string[];
  aliases: string[];
  excluded: string[];
  tokenAddresses: string[];
}

export interface MatchHit {
  narrativeId: number;
  /** 命中的词（CA 命中带 ca: 前缀） */
  term: string;
  via: "keyword" | "alias" | "ca";
}

const CA_RE = /^(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/;

/** 文本是否含词（英文词边界 / CJK 子串） */
export function containsTerm(text: string, term: string): boolean {
  const t = term.trim();
  if (!t) return false;
  const lower = text.toLowerCase();
  const tl = t.toLowerCase();
  /* 纯 ASCII 词用词边界；含 CJK 或符号的用子串 */
  if (/^[\x20-\x7e]+$/.test(tl) && /^[a-z0-9]+$/.test(tl)) {
    const re = new RegExp(`\\b${tl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    return re.test(lower);
  }
  return lower.includes(tl);
}

/** 从文本中提取疑似合约地址 token（用于 CA 精确匹配） */
export function extractAddresses(text: string): string[] {
  const out: string[] = [];
  for (const m of text.split(/[^0-9a-zA-Z]+/)) {
    if (CA_RE.test(m)) out.push(m.startsWith("0x") ? m.toLowerCase() : m);
  }
  return out;
}

export function matchNarratives(text: string, rules: MatchRule[]): MatchHit[] {
  const hits: MatchHit[] = [];
  const addrs = extractAddresses(text);
  for (const rule of rules) {
    /* 排除词一票否决 */
    if (rule.excluded.some((x) => containsTerm(text, x))) continue;
    /* CA 精确匹配（最强信号） */
    const caHit = rule.tokenAddresses.find((ca) =>
      addrs.includes(ca.startsWith("0x") ? ca.toLowerCase() : ca)
    );
    if (caHit) {
      hits.push({ narrativeId: rule.narrativeId, term: `ca:${caHit.slice(0, 12)}`, via: "ca" });
      continue;
    }
    const kw = rule.keywords.find((k) => containsTerm(text, k));
    if (kw) {
      hits.push({ narrativeId: rule.narrativeId, term: kw, via: "keyword" });
      continue;
    }
    const al = rule.aliases.find((a) => containsTerm(text, a));
    if (al) hits.push({ narrativeId: rule.narrativeId, term: al, via: "alias" });
  }
  return hits;
}

/** 逗号分隔字符串 → 干净词条数组 */
export function parseTerms(csv: string): string[] {
  return csv
    .split(/[,，]/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 2 && x.length <= 60)
    .slice(0, 40);
}
