/**
 * content.ts —— MemeRadar AI 内容管线（阶段 4）
 * 两类产物，统一存 ai_contents（全文 + facts_json + 模型 + 数据截止时间，可复核）：
 *   summary —— 叙事解读（中英各一段，Top 叙事每日生成；热度剧变时后台可手动重生成）
 *   brief   —— 每日市场简报（中英各一篇，08:00 生成、08:30 推送）
 * 红线：
 *   - 数字只能来自 facts（prompt 明示禁止编造；输出过荐股语句正则护栏，命中重试一次后失败保留旧版）
 *   - token 用量写入 ingest_log（成本可核算，验收 ≤$0.01/篇）
 */

import type Database from "better-sqlite3";
import { chatCompletion } from "@/lib/ai";
import { LIFECYCLE_LABEL, type Lifecycle } from "./heat";

const MAX_SUMMARY_NARRATIVES = 10;
const SUMMARY_MIN_HEAT = 15;
/* DeepTime 网关会忽略 thinking:disabled，模型始终先消耗推理 token（实测 300-800），
   输出预算必须给足推理+正文的余量，否则正文截断或为空 */
const BRIEF_MAX_TOKENS = 4096;
const SUMMARY_MAX_TOKENS = 2048;

/* ---------------- 荐股语句护栏（SECURITY.md §6） ---------------- */

const ADVICE_PATTERNS = [
  /\b(buy|sell|long|short|ape\s+in|load\s+up)\b[^.\n]{0,40}(\$[A-Za-z]|token|coin|now)/i,
  /(买入|卖出|做多|做空|梭哈|抄底|清仓|加仓|赶紧买|推荐买|必涨|十倍|百倍)/,
];

export function containsAdvice(text: string): boolean {
  return ADVICE_PATTERNS.some((re) => re.test(text));
}

/* ---------------- facts 构建 ---------------- */

export interface SummaryFacts {
  name_en: string;
  name_zh: string;
  heat: number;
  lifecycle: string;
  volume24h: number;
  mcapSum: number;
  liquiditySum: number;
  tokenCount: number;
  topTokens: Array<{ symbol: string; chain: string; price: number | null; change24h: number | null; volume24h: number | null }>;
}

export interface BriefFacts {
  date: string;
  topNarratives: Array<{ name_en: string; name_zh: string; heat: number; heatDelta24h: number | null; lifecycle: string; volume24h: number; tokenCount: number }>;
  lifecycleEvents: Array<{ name_en: string; name_zh: string; from: string; to: string }>;
  topTokens: Array<{ symbol: string; chain: string; narrative_en: string; change24h: number | null; volume24h: number | null }>;
}

function utc8Now(): { date: string; asof: string } {
  const d = new Date(Date.now() + 8 * 3600_000);
  const iso = d.toISOString();
  return { date: iso.slice(0, 10), asof: iso.slice(11, 16).replace("T", " ") + " UTC+8" };
}

export function buildSummaryFacts(db: Database.Database, slug: string): SummaryFacts | null {
  const n = db
    .prepare("SELECT id, name_en, name_zh FROM narratives WHERE slug = ? AND is_simulated = 0")
    .get(slug) as { id: number; name_en: string; name_zh: string } | undefined;
  if (!n) return null;
  const h = db
    .prepare("SELECT heat, lifecycle, volume_24h, mcap_sum, liquidity_sum, token_count FROM narrative_heat_snapshots WHERE narrative_id = ? ORDER BY ts DESC LIMIT 1")
    .get(n.id) as { heat: number; lifecycle: string; volume_24h: number | null; mcap_sum: number | null; liquidity_sum: number | null; token_count: number } | undefined;
  if (!h) return null;
  const topTokens = db
    .prepare(
      `SELECT t.symbol, t.chain, s.price_usd AS price, s.change_24h AS change24h, s.volume_24h AS volume24h
       FROM narrative_tokens nt
       JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0
       LEFT JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) latest ON latest.token_id = t.id
       LEFT JOIN token_snapshots s ON s.token_id = t.id AND s.ts = latest.mts
       WHERE nt.narrative_id = ? AND nt.reviewed = 1 AND nt.removed_at IS NULL
         AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')
       ORDER BY COALESCE(s.volume_24h, 0) DESC LIMIT 5`
    )
    .all(n.id) as SummaryFacts["topTokens"];
  return {
    name_en: n.name_en,
    name_zh: n.name_zh,
    heat: h.heat,
    lifecycle: h.lifecycle,
    volume24h: Math.round(h.volume_24h ?? 0),
    mcapSum: Math.round(h.mcap_sum ?? 0),
    liquiditySum: Math.round(h.liquidity_sum ?? 0),
    tokenCount: h.token_count,
    topTokens,
  };
}

export function buildBriefFacts(db: Database.Database, now: number): BriefFacts {
  const { date } = utc8Now();
  const top = db
    .prepare(
      `SELECT n.name_en, n.name_zh, h.heat, h.lifecycle, h.volume_24h, h.token_count,
              (SELECT h2.heat FROM narrative_heat_snapshots h2 WHERE h2.narrative_id = h.narrative_id AND h2.ts <= ? ORDER BY h2.ts DESC LIMIT 1) AS heat_24h_ago
       FROM narratives n
       JOIN narrative_heat_snapshots h ON h.narrative_id = n.id
         AND h.ts = (SELECT MAX(ts) FROM narrative_heat_snapshots WHERE narrative_id = n.id)
       WHERE n.status = 'active' AND n.is_simulated = 0
       ORDER BY h.heat DESC LIMIT 8`
    )
    .all(now - 86400) as Array<{ name_en: string; name_zh: string; heat: number; lifecycle: string; volume_24h: number | null; token_count: number; heat_24h_ago: number | null }>;

  const events = db
    .prepare(
      `SELECT n.name_en, n.name_zh, e.from_state, e.to_state
       FROM lifecycle_events e JOIN narratives n ON n.id = e.narrative_id
       WHERE e.ts >= ? ORDER BY e.ts DESC LIMIT 10`
    )
    .all(now - 86400) as Array<{ name_en: string; name_zh: string; from_state: string; to_state: string }>;

  const tokens = db
    .prepare(
      `SELECT t.symbol, t.chain, n.name_en AS narrative_en, s.change_24h AS change24h, s.volume_24h AS volume24h
       FROM narrative_tokens nt
       JOIN tokens t ON t.id = nt.token_id AND t.is_simulated = 0 AND t.banned = 0
       JOIN narratives n ON n.id = nt.narrative_id
       JOIN (SELECT token_id, MAX(ts) AS mts FROM token_snapshots GROUP BY token_id) latest ON latest.token_id = t.id
       JOIN token_snapshots s ON s.token_id = t.id AND s.ts = latest.mts
       WHERE nt.reviewed = 1 AND nt.removed_at IS NULL AND s.volume_24h IS NOT NULL
         AND t.chain IN ('solana', 'robinhood', 'bsc', 'base')
       ORDER BY s.volume_24h DESC LIMIT 10`
    )
    .all() as BriefFacts["topTokens"];

  return {
    date,
    topNarratives: top.map((r) => ({
      name_en: r.name_en,
      name_zh: r.name_zh,
      heat: Math.round(r.heat * 10) / 10,
      heatDelta24h: r.heat_24h_ago === null ? null : Math.round((r.heat - r.heat_24h_ago) * 10) / 10,
      lifecycle: r.lifecycle,
      volume24h: Math.round(r.volume_24h ?? 0),
      tokenCount: r.token_count,
    })),
    lifecycleEvents: events.map((e) => ({ name_en: e.name_en, name_zh: e.name_zh, from: e.from_state, to: e.to_state })),
    topTokens: tokens,
  };
}

/* ---------------- 生成 ---------------- */

interface GenResult {
  content: string;
  model: string;
  tokens: number;
}

async function generateText(system: string, facts: unknown, maxTokens: number): Promise<GenResult> {
  const messages = [
    { role: "system" as const, content: system },
    { role: "user" as const, content: `FACTS (JSON, the ONLY source of numbers you may use):\n${JSON.stringify(facts)}` },
  ];
  let r = await chatCompletion({ messages, temperature: 0.4, maxTokens });
  if (containsAdvice(r.content)) {
    /* 命中荐股护栏：加严提示重试一次；再命中则抛错（调用方保留旧版本） */
    r = await chatCompletion({
      messages: [
        { role: "system" as const, content: system + " STRICT RULE: never use words like buy/sell/long/short/买入/卖出 — describe data only." },
        messages[1],
      ],
      temperature: 0.2,
      maxTokens,
    });
    if (containsAdvice(r.content)) throw new Error("AI 输出含交易建议，已拦截");
  }
  return { content: r.content, model: r.model, tokens: r.usage?.total_tokens ?? 0 };
}

const lcLabel = (lc: string, lang: "en" | "zh") =>
  LIFECYCLE_LABEL[lc as Lifecycle]?.[lang] ?? lc;

/** 单个叙事的中英摘要；写库（调用方负责 ingest_log） */
export async function generateNarrativeSummary(
  db: Database.Database,
  slug: string
): Promise<{ tokens: number } | null> {
  const facts = buildSummaryFacts(db, slug);
  if (!facts) return null;
  const { asof } = utc8Now();

  const en = await generateText(
    "You write narrative intelligence summaries for crypto researchers. Using ONLY the numbers in the FACTS JSON, " +
      "write 100-150 words in English: what this narrative is (infer from its name and top tokens), its current heat " +
      `(${facts.heat}/100, stage: ${lcLabel(facts.lifecycle, "en")}), and what the linked tokens' data shows. ` +
      "Neutral, factual tone. Plain text, no markdown headers, no lists. No trading advice, no price predictions.",
    facts,
    SUMMARY_MAX_TOKENS
  );
  const zh = await generateText(
    "你是加密市场叙事情报分析师。只使用 FACTS JSON 里的数字，用中文写 150-220 字：这个叙事是什么（从名称与头部代币推断）、" +
      `当前热度（${facts.heat}/100，阶段：${lcLabel(facts.lifecycle, "zh")}）、关联代币的数据说明了什么。` +
      "客观克制，纯文本，不用 Markdown 标题与列表。禁止任何买卖建议与价格预测。",
    facts,
    SUMMARY_MAX_TOKENS
  );

  const insert = db.prepare(
    `INSERT INTO ai_contents (kind, ref_slug, lang, content, facts_json, model, data_asof)
     VALUES ('summary', ?, ?, ?, ?, ?, ?)`
  );
  const fj = JSON.stringify(facts);
  db.transaction(() => {
    insert.run(slug, "en", en.content, fj, en.model, asof);
    insert.run(slug, "zh", zh.content, fj, zh.model, asof);
  })();
  return { tokens: en.tokens + zh.tokens };
}

/** 为 Top 叙事批量生成摘要（每日 generate 步骤调用） */
export async function generateTopSummaries(db: Database.Database): Promise<{ generated: number; tokens: number; failed: string[] }> {
  const slugs = db
    .prepare(
      `SELECT n.slug FROM narratives n
       JOIN narrative_heat_snapshots h ON h.narrative_id = n.id
         AND h.ts = (SELECT MAX(ts) FROM narrative_heat_snapshots WHERE narrative_id = n.id)
       WHERE n.status = 'active' AND n.is_simulated = 0 AND h.heat >= ? AND h.token_count > 0
       ORDER BY h.heat DESC LIMIT ?`
    )
    .all(SUMMARY_MIN_HEAT, MAX_SUMMARY_NARRATIVES) as { slug: string }[];

  let generated = 0;
  let tokens = 0;
  const failed: string[] = [];
  for (const { slug } of slugs) {
    try {
      const r = await generateNarrativeSummary(db, slug);
      if (r) {
        generated++;
        tokens += r.tokens;
      }
    } catch (e) {
      console.error(`[radar/content] 摘要生成失败 ${slug}:`, e);
      failed.push(slug);
    }
  }
  return { generated, tokens, failed };
}

/** 每日简报（中英各一篇）；同日期重复生成会替换旧版本（幂等） */
export async function generateDailyBrief(
  db: Database.Database,
  now: number
): Promise<{ date: string; tokens: number }> {
  const facts = buildBriefFacts(db, now);
  const { asof } = utc8Now();
  const fj = JSON.stringify(facts);

  const en = await generateText(
    "You write the MemeRadar Daily Brief for crypto researchers. Using ONLY the numbers in the FACTS JSON, write 180-260 words in English, plain text with short paragraphs (no markdown headers): " +
      "1) today's heat leaderboard highlights and notable 24h heat changes, 2) lifecycle stage transitions if any, " +
      "3) what the highest-volume tokens across narratives show. End with one sentence reminding readers this is data aggregation, not investment advice. " +
      "Neutral tone, no hype words, no trading advice, no price predictions.",
    facts,
    BRIEF_MAX_TOKENS
  );
  const zh = await generateText(
    "你是 MemeRadar 每日简报的撰稿人。只使用 FACTS JSON 里的数字，用中文写 250-400 字，纯文本短段落（不用 Markdown 标题）： " +
      "1) 今日热度榜亮点与值得注意的 24h 热度变化；2) 生命周期阶段迁移（如有）；3) 各叙事下成交量最高的代币反映了什么。 " +
      "结尾用一句话提醒读者：本文为数据聚合，不构成投资建议。客观克制，不堆砌形容词，禁止买卖建议与价格预测。",
    facts,
    BRIEF_MAX_TOKENS
  );

  const insert = db.prepare(
    `INSERT INTO ai_contents (kind, ref_slug, lang, content, facts_json, model, data_asof, brief_date)
     VALUES ('brief', NULL, ?, ?, ?, ?, ?, ?)`
  );
  const del = db.prepare("DELETE FROM ai_contents WHERE kind = 'brief' AND brief_date = ? AND lang = ?");
  db.transaction(() => {
    del.run(facts.date, "en");
    del.run(facts.date, "zh");
    insert.run("en", en.content, fj, en.model, asof, facts.date);
    insert.run("zh", zh.content, fj, zh.model, asof, facts.date);
  })();
  return { date: facts.date, tokens: en.tokens + zh.tokens };
}
