/**
 * calls-translate.ts —— Track Record 英文自动生成（中文 → 英文）
 *
 * 范围：叙事 / 论点 / 催化剂 / 风险 / 证伪条件 / 成功标准 / 每条更新内容 / 复盘教训。
 * 枚举（stance、verdict、narrativeType…）与数字、地址、标签一律不翻——显示层已有词典。
 *
 * 设计要点（2026-12 事故后整改）：
 * - 一次请求打包一条记录的全部待译字段（JSON 进 JSON 出），避免 N 次网关调用把抖动放大成超时；
 * - 总预算硬超时（withBudget）+ 单次调用超时，AI 网关卡死时立刻放弃，绝不阻塞判断落库；
 * - 源文不含中文的字段直接原样沿用，不浪费 token，也不会被模型改写；
 * - 返回值一律经纯函数清洗（长度、条数对齐）后才允许入库，脏数据进不了 calls.json。
 */

import { aiConfigured, chatCompletion } from "@/lib/ai";
import { withBudget } from "@/lib/translate";
import type { Call, CallRecord, CallUpdate, TranslationPatch } from "@/lib/calls";

/** 一条记录的翻译总预算（毫秒） */
const DEFAULT_BUDGET_MS = 45_000;
/** 单次 AI 调用超时（毫秒） */
const DEFAULT_CALL_TIMEOUT_MS = 30_000;

const SYSTEM_PROMPT = [
  "You are a professional crypto and financial research translator (Chinese → English).",
  "The user sends a JSON object whose values are Chinese research notes (a string, or an array of strings).",
  "Translate every value into natural, professional English.",
  "Rules: keep tickers ($ABC), token names, contract addresses, numbers, dates, times, percentages, URLs and Markdown syntax unchanged;",
  "do not add, remove or reorder any content; arrays must keep exactly the same length and order;",
  "return ONLY a JSON object with exactly the same keys — no explanations, no code fences.",
].join(" ");

/** 各字段长度上限（与 calls.ts schema 对齐） */
const LIMITS = {
  narrative: 200,
  thesis: 4000,
  catalysts: 300,
  risks: 300,
  invalidation: 1000,
  successCriteria: 1000,
  update: 4000,
  lessons: 4000,
} as const;

export interface TranslateOptions {
  /** 整条记录翻译总预算（毫秒），默认 45000 */
  budgetMs?: number;
  /** 单次 AI 调用超时（毫秒），默认 30000 */
  callTimeoutMs?: number;
}

/** 未配置 AI 供应商：英文生成直接跳过（不阻塞写入） */
export class TranslationUnavailableError extends Error {
  constructor() {
    super("未配置 AI 供应商（DEEPTIME_API_KEY），跳过英文生成");
    this.name = "TranslationUnavailableError";
  }
}

/** 是否含中日韩表意文字（决定该字段是否需要翻译） */
export function hasCjk(text: string): boolean {
  return /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/.test(text);
}

/* ---------------- 纯函数：待译字段与译文清洗 ---------------- */

/** Call 的待译字段（只含有内容的字段） */
export function callSourceFields(call: Call): Record<string, string | string[]> {
  const fields: Record<string, string | string[]> = {
    narrative: call.narrative,
    thesis: call.thesis,
    invalidation: call.invalidation,
  };
  if (call.catalysts.length > 0) fields.catalysts = call.catalysts;
  if (call.risks.length > 0) fields.risks = call.risks;
  if (call.successCriteria) fields.successCriteria = call.successCriteria;
  return fields;
}

/** 整条记录的待译字段；force=false 时跳过已有英文的字段 */
export function recordSourceFields(
  record: CallRecord,
  opts: { force?: boolean } = {}
): Record<string, string | string[]> {
  const fields: Record<string, string | string[]> = {};
  const { call } = record;
  for (const [key, value] of Object.entries(callSourceFields(call))) {
    const enKey = `${key}En` as "narrativeEn" | "thesisEn" | "catalystsEn" | "risksEn" | "invalidationEn" | "successCriteriaEn";
    if (opts.force || call[enKey] === undefined) fields[key] = value;
  }
  record.updates.forEach((u, i) => {
    if (opts.force || u.contentEn === undefined) fields[`update:${i}`] = u.content;
  });
  if (record.outcome && (opts.force || record.outcome.lessonsEn === undefined)) {
    fields.lessons = record.outcome.lessons;
  }
  return fields;
}

function cleanString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s) return null;
  return s.length > max ? s.slice(0, max) : s;
}

function cleanList(value: unknown, length: number, max: number): string[] | null {
  if (!Array.isArray(value) || value.length !== length) return null;
  const out: string[] = [];
  for (const item of value) {
    const s = cleanString(item, max);
    if (s === null) return null;
    out.push(s);
  }
  return out;
}

/**
 * 把「字段名 → 译文」清洗成可入库的 Call 英文补丁。
 * 只处理 keys 指定的字段；缺失或不合规的字段记入 missing（调用方据此提示，不写脏数据）。
 */
export function applyCallTranslation(
  call: Call,
  values: Record<string, unknown>,
  keys: string[] = Object.keys(callSourceFields(call))
): { patch: Partial<Call>; missing: string[] } {
  const patch: Partial<Call> = {};
  const missing: string[] = [];
  const source = callSourceFields(call);

  for (const key of keys) {
    if (!(key in source)) continue;
    if (key === "catalysts" || key === "risks") {
      const list = cleanList(values[key], call[key].length, LIMITS[key]);
      if (!list) {
        missing.push(key);
        continue;
      }
      if (key === "catalysts") patch.catalystsEn = list;
      else patch.risksEn = list;
      continue;
    }
    const s = cleanString(values[key], LIMITS[key as keyof typeof LIMITS]);
    if (s === null) {
      missing.push(key);
      continue;
    }
    if (key === "narrative") patch.narrativeEn = s;
    else if (key === "thesis") patch.thesisEn = s;
    else if (key === "invalidation") patch.invalidationEn = s;
    else patch.successCriteriaEn = s;
  }
  return { patch, missing };
}

/** 把整条记录的译文清洗成补丁（updates 用下标定位；未复盘不写 lessons） */
export function buildTranslationPatch(
  record: CallRecord,
  values: Record<string, unknown>,
  opts: { force?: boolean } = {}
): { patch: TranslationPatch; missing: string[] } {
  const plan = recordSourceFields(record, opts);
  const callValues: Record<string, unknown> = {};
  const callKeys: string[] = [];
  const updates: Record<number, string> = {};
  let lessons: string | null = null;
  const missing: string[] = [];

  for (const key of Object.keys(plan)) {
    if (key.startsWith("update:")) {
      const i = Number(key.slice("update:".length));
      const s = cleanString(values[key], LIMITS.update);
      if (s === null) missing.push(key);
      else updates[i] = s;
    } else if (key === "lessons") {
      const s = cleanString(values[key], LIMITS.lessons);
      if (s === null) missing.push(key);
      else lessons = s;
    } else {
      callKeys.push(key);
      callValues[key] = values[key];
    }
  }

  const callPart = applyCallTranslation(record.call, callValues, callKeys);
  const patch: TranslationPatch = {};
  if (Object.keys(callPart.patch).length > 0) patch.call = callPart.patch;
  if (Object.keys(updates).length > 0) patch.updates = updates;
  if (lessons !== null && record.outcome) patch.outcome = { lessonsEn: lessons };
  return { patch, missing: [...callPart.missing, ...missing] };
}

/* ---------------- AI 调用 ---------------- */

function parseJsonObject(raw: string): Record<string, unknown> {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("AI 返回不是 JSON 对象");
  const parsed: unknown = JSON.parse(text.slice(start, end + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("AI 返回不是 JSON 对象");
  }
  return parsed as Record<string, unknown>;
}

export interface TranslateFieldsResult {
  /** 字段名 → 译文（缺失/不合规的字段不出现） */
  values: Record<string, string | string[]>;
  /** 走 AI 翻译的字段数 */
  aiFields: number;
  /** 源文无中文、直接原样沿用的字段数 */
  passthroughFields: number;
}

/**
 * 翻译一批字段（JSON 进 JSON 出，一次调用）。
 * 失败（未配置 AI / 超时 / 网关报错 / 返回非 JSON）一律抛错，由调用方决定跳过。
 */
export async function translateFields(
  fields: Record<string, string | string[]>,
  opts: TranslateOptions = {}
): Promise<TranslateFieldsResult> {
  const values: Record<string, string | string[]> = {};
  const toAi: Record<string, string | string[]> = {};
  let passthroughFields = 0;

  for (const [key, value] of Object.entries(fields)) {
    const needsAi = Array.isArray(value) ? value.some(hasCjk) : hasCjk(value);
    if (needsAi) toAi[key] = value;
    else {
      values[key] = value;
      passthroughFields++;
    }
  }
  if (Object.keys(toAi).length === 0) return { values, aiFields: 0, passthroughFields };
  if (!aiConfigured()) throw new TranslationUnavailableError();

  const budgetMs = opts.budgetMs ?? DEFAULT_BUDGET_MS;
  const callTimeoutMs = opts.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
  const result = await withBudget(
    () =>
      chatCompletion({
        temperature: 0.2,
        json: true,
        timeoutMs: callTimeoutMs,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(toAi) },
        ],
      }),
    budgetMs
  );

  const parsed = parseJsonObject(result.content);
  let aiFields = 0;
  for (const [key, source] of Object.entries(toAi)) {
    const got = parsed[key];
    if (Array.isArray(source)) {
      const list = cleanList(got, source.length, 100_000);
      if (list) {
        values[key] = list;
        aiFields++;
      }
    } else {
      const s = cleanString(got, 100_000);
      if (s !== null) {
        values[key] = s;
        aiFields++;
      }
    }
  }
  return { values, aiFields, passthroughFields };
}

/* ---------------- 三个写入点 + 整条补译 ---------------- */

/** 新建判断：返回可直接并入 Call 的英文字段 */
export async function translateCallFields(
  call: Call,
  opts: TranslateOptions = {}
): Promise<{ patch: Partial<Call>; missing: string[] }> {
  const plan = callSourceFields(call);
  const { values } = await translateFields(plan, opts);
  return applyCallTranslation(call, values, Object.keys(plan));
}

/** 追加更新：返回可直接并入 Update 的英文字段 */
export async function translateUpdateContent(
  update: Pick<CallUpdate, "content">,
  opts: TranslateOptions = {}
): Promise<{ contentEn?: string }> {
  const { values } = await translateFields({ content: update.content }, opts);
  const s = cleanString(values.content, LIMITS.update);
  return s === null ? {} : { contentEn: s };
}

/** 复盘关闭：返回可直接并入 Outcome 的英文字段 */
export async function translateLessons(
  lessons: string,
  opts: TranslateOptions = {}
): Promise<{ lessonsEn?: string }> {
  const { values } = await translateFields({ lessons }, opts);
  const s = cleanString(values.lessons, LIMITS.lessons);
  return s === null ? {} : { lessonsEn: s };
}

export interface RecordTranslation {
  patch: TranslationPatch;
  /** 计划内但没拿到合规译文的字段 */
  missing: string[];
  aiFields: number;
  passthroughFields: number;
}

/** 整条记录补译（后台「重新生成英文」与存量补齐用） */
export async function translateRecord(
  record: CallRecord,
  opts: TranslateOptions & { force?: boolean } = {}
): Promise<RecordTranslation> {
  const plan = recordSourceFields(record, opts);
  const { values, aiFields, passthroughFields } = await translateFields(plan, opts);
  const { patch, missing } = buildTranslationPatch(record, values, opts);
  return { patch, missing, aiFields, passthroughFields };
}
