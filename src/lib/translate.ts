/**
 * translate.ts —— Markdown 文章自动翻译（中文 → 英文）
 *
 * 首选 DeepTime API（统一客户端 @/lib/ai，服务器配置 DEEPTIME_API_KEY）；
 * 未配置 key 时回退 MyMemory 免费接口（匿名额度约 5000 字符/天，仅作兜底）。
 *
 * 翻译策略：
 * - frontmatter：翻译 title / excerpt，其余字段（日期、分类、标签、封面、K线链接）保持不变
 * - 正文：LLM 整段翻译（保留 Markdown/代码块/链接结构）；MyMemory 兜底时逐行翻译并占位保护
 *
 * 健壮性（2026-12 整改）：
 * - 总预算：整篇翻译超过 budgetMs 立即失败，避免 AI 网关卡死时请求挂几十分钟
 *   （实测网关偶发无响应，原逻辑 90s 超时 × 3 次尝试 × 串行分段，单篇最长拖到 39 分钟）
 * - 并发：正文分段最多 concurrency 路并行，串行会把网关抖动放大成整篇超时
 * - 单次调用超时独立可配（默认 45s，短于 ai.ts 的 90s 默认值）
 */

import { parseMarkdown, buildMarkdown, type FrontmatterFields } from "@/lib/frontmatter";
import { aiConfigured, chatCompletion } from "@/lib/ai";

/* ---------------- 预算与并发 ---------------- */

/** 整篇翻译总预算（毫秒） */
const DEFAULT_BUDGET_MS = 150_000;
/** 单次 AI 调用超时（毫秒） */
const DEFAULT_CALL_TIMEOUT_MS = 45_000;
/** 正文分段并发数 */
const DEFAULT_CONCURRENCY = 3;
/** 单个分段的最大字符数 */
const MAX_CHUNK_CHARS = 4000;

export interface TranslateOptions {
  /** 整篇翻译总预算（毫秒），默认 150000 */
  budgetMs?: number;
  /** 单次 AI 调用超时（毫秒），默认 45000 */
  callTimeoutMs?: number;
  /** 正文分段并发数，默认 3 */
  concurrency?: number;
}

/** 翻译超时（总预算耗尽）：与「AI 报错」区分，便于前端提示稍后重试 */
export class TranslateTimeoutError extends Error {
  constructor(ms: number) {
    super(`翻译超时：超过 ${Math.round(ms / 1000)} 秒未完成（AI 网关响应过慢），请稍后重试`);
    this.name = "TranslateTimeoutError";
  }
}

/** 给异步任务套一个硬超时：超时立即 reject，底层任务自行结束（各自带超时，不会泄漏） */
export async function withBudget<T>(work: () => Promise<T>, budgetMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TranslateTimeoutError(budgetMs)), budgetMs);
  });
  try {
    return await Promise.race([work(), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** 有界并发映射：保持输入顺序，任一任务失败立即整体失败 */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i]);
    }
  };
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker);
  await Promise.all(workers);
  return results;
}

/* ---------------- DeepTime（首选） ---------------- */

async function aiTranslate(
  text: string,
  deadline: number,
  callTimeoutMs: number
): Promise<string> {
  const left = deadline - Date.now();
  if (left <= 0) throw new TranslateTimeoutError(callTimeoutMs);
  const r = await chatCompletion({
    temperature: 0.2,
    timeoutMs: Math.min(callTimeoutMs, left),
    messages: [
      {
        role: "system",
        content:
          "你是专业的加密货币与金融内容翻译。把用户给的中文 Markdown 片段翻译成地道、专业的英文。" +
          "严格保留 Markdown 语法结构（标题层级、列表、引用、表格、链接、图片、行内代码），" +
          "代码块内容原样保留不翻译；不增删任何内容；只输出译文，不要任何解释或前后缀。",
      },
      { role: "user", content: text },
    ],
  });
  return r.content;
}

/** 按空行分段，每段 ≤ maxChars，尽量不在段落中间断开 */
function splitByParagraphs(text: string, maxChars: number): string[] {
  const paras = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let cur = "";
  for (const p of paras) {
    if (cur && cur.length + p.length + 2 > maxChars) {
      chunks.push(cur);
      cur = p;
    } else {
      cur = cur ? `${cur}\n\n${p}` : p;
    }
  }
  if (cur.trim()) chunks.push(cur);
  return chunks;
}

/* ---------------- MyMemory（兜底） ---------------- */

const MYMEMORY_API = "https://api.mymemory.translated.net/get";
const CHUNK_SIZE = 260;
const REQUEST_DELAY_MS = 350;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > CHUNK_SIZE) {
    let cut = rest.lastIndexOf("。", CHUNK_SIZE);
    if (cut < CHUNK_SIZE / 2) cut = rest.lastIndexOf("；", CHUNK_SIZE);
    if (cut < CHUNK_SIZE / 2) cut = rest.lastIndexOf("，", CHUNK_SIZE);
    if (cut < CHUNK_SIZE / 2) cut = CHUNK_SIZE;
    chunks.push(rest.slice(0, cut + 1));
    rest = rest.slice(cut + 1);
  }
  if (rest.trim()) chunks.push(rest);
  return chunks;
}

async function mymemorySegment(text: string): Promise<string> {
  const res = await fetch(
    `${MYMEMORY_API}?q=${encodeURIComponent(text)}&langpair=zh-CN|en-US`,
    { signal: AbortSignal.timeout(20000) }
  );
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = (await res.json()) as {
    responseStatus?: number;
    responseDetails?: string;
    responseData?: { translatedText?: string };
  };
  if (data.responseStatus !== 200 || !data.responseData?.translatedText) {
    throw new Error(data.responseDetails || "MyMemory 无结果（可能超出每日免费额度）");
  }
  return data.responseData.translatedText;
}

async function mymemoryText(text: string): Promise<string> {
  const chunks = chunkText(text);
  const out: string[] = [];
  for (const chunk of chunks) {
    out.push(await mymemorySegment(chunk));
    await sleep(REQUEST_DELAY_MS);
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

/* ---------------- 对外接口 ---------------- */

/** 翻译任意文本（自动选择 provider） */
export async function translateText(
  text: string,
  opts: TranslateOptions = {}
): Promise<string> {
  if (!aiConfigured()) return mymemoryText(text);
  const budgetMs = opts.budgetMs ?? DEFAULT_BUDGET_MS;
  const callTimeoutMs = opts.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
  const deadline = Date.now() + budgetMs;
  return withBudget(() => aiTranslate(text, deadline, callTimeoutMs), budgetMs);
}

/** 翻译整篇 Markdown（frontmatter + 正文），返回英文版完整文本 */
export async function translateMarkdown(
  raw: string,
  opts: TranslateOptions = {}
): Promise<string> {
  const { fields, body } = parseMarkdown(raw);

  if (!aiConfigured()) {
    /* MyMemory 兜底：逐行翻译，代码块与表格行原样保留 */
    const enFields: FrontmatterFields = {
      ...fields,
      title: await mymemoryText(fields.title),
      excerpt: fields.excerpt ? await mymemoryText(fields.excerpt) : "",
    };
    const outLines: string[] = [];
    let inFence = false;
    for (const line of body.split(/\r?\n/)) {
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        outLines.push(line);
        continue;
      }
      if (inFence || !line.trim() || /^\s*\|.*\|\s*$/.test(line)) {
        outLines.push(line);
        continue;
      }
      outLines.push(await mymemoryLine(line));
      await sleep(REQUEST_DELAY_MS);
    }
    return buildMarkdown(enFields, outLines.join("\n"));
  }

  const budgetMs = opts.budgetMs ?? DEFAULT_BUDGET_MS;
  const callTimeoutMs = opts.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
  const concurrency = opts.concurrency ?? DEFAULT_CONCURRENCY;
  const deadline = Date.now() + budgetMs;

  return withBudget(async () => {
    /* 标题与摘要并发翻译 */
    const [title, excerpt] = await Promise.all([
      aiTranslate(fields.title, deadline, callTimeoutMs),
      fields.excerpt ? aiTranslate(fields.excerpt, deadline, callTimeoutMs) : Promise.resolve(""),
    ]);
    const enFields: FrontmatterFields = { ...fields, title, excerpt };

    /* 正文按空行分段（≤4000 字符），有界并发翻译，保留代码块/表格/链接结构 */
    const parts = splitByParagraphs(body, MAX_CHUNK_CHARS);
    const translated = await mapWithConcurrency(parts, concurrency, (part) =>
      aiTranslate(part, deadline, callTimeoutMs)
    );
    return buildMarkdown(enFields, translated.join("\n\n"));
  }, budgetMs);
}

/** MyMemory 行内翻译：占位符保护行内代码 / 链接 / URL */
async function mymemoryLine(line: string): Promise<string> {
  const tokens: string[] = [];
  const protectedText = line.replace(
    /(`[^`]+`)|(!?\[[^\]]*\]\([^)]+\))|(https?:\/\/[^\s)<>"']+)/g,
    (m) => {
      tokens.push(m);
      return ` ZXQ${tokens.length - 1}ZXQ `;
    }
  );
  const translated = await mymemoryText(protectedText);
  return translated.replace(/ZXQ\s*(\d+)\s*ZXQ/g, (_, i: string) => {
    const idx = Number(i);
    return tokens[idx] ?? "";
  });
}
