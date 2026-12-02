/**
 * classify.ts —— DeepSeek 代币→叙事分类
 * 语义（DEVELOPMENT_PLAN 阶段 2 验收 #4）：
 *   置信度 ≥ 0.6 → 直接生效（narrative_tokens.reviewed=1, source=ai）
 *   0.3 ≤ 置信度 < 0.6 → 进入人工审核队列（reviewed=0，不参与热度计算）
 *   < 0.3 或 AI 判断无匹配 → classify_status='skipped'
 * 每次采集运行最多 1 次 API 调用（≤20 个代币合并为一个请求），成本可控。
 */

import type Database from "better-sqlite3";

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-chat"; // 与主站翻译/复盘同通道
export const AUTO_APPROVE_THRESHOLD = 0.6;
export const QUEUE_THRESHOLD = 0.3;
const BATCH_SIZE = 20;

export interface PendingToken {
  id: number;
  chain: string;
  address: string;
  symbol: string;
  name: string;
  mcap: number | null;
}

export interface ClassifySuggestion {
  address: string;
  slug: string | null;
  confidence: number;
  reason: string;
}

interface NarrativeOption {
  slug: string;
  name_en: string;
  keywords: string;
}

/** 组装分类提示词（叙事清单稳定 → DeepSeek 上下文缓存命中率高） */
export function buildClassifyMessages(
  tokens: PendingToken[],
  narratives: NarrativeOption[]
): Array<{ role: string; content: string }> {
  const narrativeList = narratives
    .map((n) => `- ${n.slug}: ${n.name_en} (keywords: ${n.keywords})`)
    .join("\n");
  const tokenList = tokens
    .map(
      (t) =>
        `- address: ${t.address} | chain: ${t.chain} | symbol: ${t.symbol} | name: ${t.name}` +
        (t.mcap ? ` | mcap: $${Math.round(t.mcap)}` : "")
    )
    .join("\n");
  return [
    {
      role: "system",
      content:
        "You classify crypto tokens into market narratives. Pick AT MOST ONE narrative per token " +
        "from the provided list, based on the token's name/symbol identity (not price action). " +
        "If none fits well, use slug null. Confidence: 0.9+=obvious identity match, 0.6-0.9=likely, " +
        "0.3-0.6=guess, <0.3=unknown. Reply with JSON only: " +
        '{"results":[{"address":"...","slug":"...or null","confidence":0.0,"reason":"<=12 words"}]}',
    },
    {
      role: "user",
      content: `Narratives:\n${narrativeList}\n\nTokens:\n${tokenList}`,
    },
  ];
}

/** 容错解析 AI 响应：剥离代码围栏、截取首个 JSON 对象、校验 slug 白名单与地址回属 */
export function parseClassifyResponse(
  text: string,
  validSlugs: Set<string>,
  batchAddresses: Set<string>
): ClassifySuggestion[] {
  let cleaned = text.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(cleaned);
  if (fence) cleaned = fence[1].trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return [];
  }
  const results = (parsed as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: ClassifySuggestion[] = [];
  for (const r of results) {
    const address = typeof (r as { address?: unknown })?.address === "string" ? (r as { address: string }).address : "";
    if (!batchAddresses.has(address)) continue; // 只接受本批次地址，防幻觉
    const rawSlug = (r as { slug?: unknown }).slug;
    const slug = typeof rawSlug === "string" && validSlugs.has(rawSlug) ? rawSlug : null;
    let confidence = Number((r as { confidence?: unknown }).confidence);
    if (!Number.isFinite(confidence)) confidence = 0;
    confidence = Math.min(1, Math.max(0, confidence));
    const reason = String((r as { reason?: unknown }).reason ?? "").slice(0, 120);
    out.push({ address, slug, confidence, reason });
  }
  return out;
}

export interface ClassifyRunStats {
  attempted: number;
  autoApproved: number;
  queued: number;
  skipped: number;
  apiCalled: boolean;
}

/** 主入口：取待分类代币 → DeepSeek → 按置信度分流（无 API Key 时安静跳过） */
export async function classifyPendingTokens(db: Database.Database): Promise<ClassifyRunStats> {
  const stats: ClassifyRunStats = { attempted: 0, autoApproved: 0, queued: 0, skipped: 0, apiCalled: false };
  if (!process.env.DEEPSEEK_API_KEY) return stats;

  const tokens = db
    .prepare(
      `SELECT t.id, t.chain, t.address, t.symbol, t.name,
              (SELECT s.mcap FROM token_snapshots s WHERE s.token_id = t.id ORDER BY s.ts DESC LIMIT 1) AS mcap
       FROM tokens t
       WHERE t.classify_status = 'pending' AND t.is_simulated = 0
       ORDER BY t.id DESC LIMIT ?`
    )
    .all(BATCH_SIZE) as PendingToken[];
  if (!tokens.length) return stats;
  stats.attempted = tokens.length;

  const narratives = db
    .prepare("SELECT slug, name_en, keywords FROM narratives WHERE status = 'active'")
    .all() as NarrativeOption[];
  if (!narratives.length) return stats;

  const res = await fetch(DEEPSEEK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: buildClassifyMessages(tokens, narratives),
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`DeepSeek HTTP ${res.status}`);
  stats.apiCalled = true;
  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("DeepSeek 返回为空");

  const suggestions = parseClassifyResponse(
    content,
    new Set(narratives.map((n) => n.slug)),
    new Set(tokens.map((t) => t.address))
  );
  const byAddress = new Map(tokens.map((t) => [t.address, t]));
  const narrativeIdBySlug = new Map(
    (db.prepare("SELECT id, slug FROM narratives").all() as { id: number; slug: string }[]).map((r) => [r.slug, r.id])
  );

  const insertNt = db.prepare(
    `INSERT INTO narrative_tokens (narrative_id, token_id, relevance, source, reviewed)
     VALUES (?, ?, ?, 'ai', ?)
     ON CONFLICT(narrative_id, token_id) DO UPDATE SET relevance = excluded.relevance`
  );
  const markToken = db.prepare(
    "UPDATE tokens SET classify_status = ?, classify_attempted_at = datetime('now') WHERE id = ?"
  );

  db.transaction(() => {
    for (const s of suggestions) {
      const token = byAddress.get(s.address);
      if (!token) continue;
      if (s.slug && s.confidence >= AUTO_APPROVE_THRESHOLD) {
        const nid = narrativeIdBySlug.get(s.slug);
        if (nid) {
          insertNt.run(nid, token.id, s.confidence, 1);
          markToken.run("done", token.id);
          stats.autoApproved++;
          continue;
        }
      }
      if (s.slug && s.confidence >= QUEUE_THRESHOLD) {
        const nid = narrativeIdBySlug.get(s.slug);
        if (nid) {
          insertNt.run(nid, token.id, s.confidence, 0); // 审核队列
          markToken.run("done", token.id);
          stats.queued++;
          continue;
        }
      }
      markToken.run("skipped", token.id);
      stats.skipped++;
    }
    /* AI 没返回的代币（漏答）保持 pending，下轮再试；但防止死循环：超过 5 次尝试标记 skipped */
    const answered = new Set(suggestions.map((s) => s.address));
    for (const t of tokens) {
      if (!answered.has(t.address)) {
        const attempts = db
          .prepare("SELECT value FROM radar_kv WHERE key = ?")
          .get(`cls:${t.id}`) as { value: string } | undefined;
        const n = Number(attempts?.value ?? "0") + 1;
        db.prepare("INSERT INTO radar_kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
          .run(`cls:${t.id}`, String(n));
        if (n >= 5) markToken.run("skipped", t.id);
      }
    }
  })();

  return stats;
}
