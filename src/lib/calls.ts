/**
 * calls.ts —— Track Record 核心数据模型（Zod schema 为唯一事实来源，类型全部推导）
 *
 * 结构：CallRecord = { call: Call（发布后锁定）, updates: Update[]（只追加）, outcome: Outcome|null }
 *
 * 规则：
 * - invalidation（什么情况算我错）新 Call 必填；
 * - disclosure.position 的 "unknown" 仅允许历史记录（isHistorical=true）使用；
 * - 价格快照可标 source:"manual"（自动抓取失败手填时）；
 * - 判断总数/胜率/中位数等派生指标见 calls-stats.ts，不在此处存储。
 */

import { z } from "zod";

/* ---------- 枚举 ---------- */

export const STANCES = ["watch", "bullish", "bearish", "avoid"] as const;
export const StanceSchema = z.enum(STANCES);

/** 常用叙事类型（表单 datalist 建议项，允许输入任意 kebab-case 自定义值） */
export const NARRATIVE_TYPES = [
  "meme-culture",
  "event-driven",
  "ip",
  "celebrity",
  "ai",
  "utility",
  "gaming",
  "defi",
  "other",
] as const;
export const NarrativeTypeSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,29}$/, "叙事类型为小写字母/数字/连字符（如 meme-culture）");

export const HORIZONS = ["intraday", "days", "weeks", "months"] as const;
export const HorizonSchema = z.enum(HORIZONS);

export const POSITIONS = ["none", "holding", "sold", "unknown"] as const;
export const DisclosurePositionSchema = z.enum(POSITIONS);

export const UPDATE_TYPES = ["note", "thesis-change", "position-change", "closed"] as const;
export const UpdateTypeSchema = z.enum(UPDATE_TYPES);

export const POSITION_ACTIONS = ["add", "reduce", "exit"] as const;

export const VERDICTS = ["correct", "partly", "wrong", "unresolved"] as const;
export const VerdictSchema = z.enum(VERDICTS);

export const MISTAKE_TYPES = [
  "narrative-fade",
  "late-entry",
  "liquidity",
  "rug",
  "timing",
  "sizing",
  "other",
] as const;

/* ---------- 子结构 ---------- */

/** 利益披露（必填）。position:"unknown" 仅限历史记录（见 CallSchema 交叉校验） */
export const DisclosureSchema = z.object({
  position: DisclosurePositionSchema,
  entryPrice: z.number().positive().optional(),
  entryAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "entryAt 需为日期").optional(),
  sizeTier: z.enum(["small", "medium", "large"]).optional(),
  sponsored: z.boolean(),
  referral: z.boolean(),
  sourceOfIdea: z.string().max(200).optional(),
});

/** ISO 时间，精确到分钟（秒恒为 00） */
const MinuteIsoSchema = z
  .string()
  .refine((s) => {
    const t = Date.parse(s);
    if (Number.isNaN(t)) return false;
    const sec = Number(s.slice(17, 19));
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) && sec === 0;
  }, "时间需为 ISO 格式且精确到分钟（如 2026-11-20T14:30）");

/** 价格来源：auto=接口自动抓取，manual=抓取失败手填 */
export const PriceSourceSchema = z.enum(["auto", "manual"]);

/* ---------- Call（发布后锁定） ---------- */

export const CallSchema = z
  .object({
    id: z
      .string()
      .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9][a-z0-9-]*$/, "id 形如 2026-11-20-huss"),
    chain: z.string().min(1).max(40),
    tokenName: z.string().min(1).max(80),
    symbol: z.string().min(1).max(20),
    contractAddress: z
      .string()
      .regex(/^[0-9a-zA-Z]{20,80}$/, "合约地址格式不正确"),
    calledAt: MinuteIsoSchema,
    proofUrl: z.string().url().optional(),
    stance: StanceSchema,
    priceAtCall: z.number().positive(),
    mcapAtCall: z.number().positive(),
    liquidityAtCall: z.number().positive().optional(),
    holdersAtCall: z.number().int().positive().optional(),
    narrative: z.string().min(2).max(200),
    thesis: z.string().min(2).max(4000),
    catalysts: z.array(z.string().min(1).max(300)).max(10).default([]),
    risks: z.array(z.string().min(1).max(300)).max(10).default([]),
    narrativeType: NarrativeTypeSchema,
    horizon: HorizonSchema,
    invalidation: z.string().min(2).max(1000),
    successCriteria: z.string().max(1000).optional(),
    /* ---- 英文译文（可选）----
     * 由后台自动生成，可随时补写/重生成；译文不是判断本身，故不在 LOCKED_CALL_FIELDS 内。 */
    narrativeEn: z.string().min(1).max(200).optional(),
    thesisEn: z.string().min(1).max(4000).optional(),
    catalystsEn: z.array(z.string().min(1).max(300)).max(10).optional(),
    risksEn: z.array(z.string().min(1).max(300)).max(10).optional(),
    invalidationEn: z.string().min(1).max(1000).optional(),
    successCriteriaEn: z.string().min(1).max(1000).optional(),
    targetMcap: z.number().positive().optional(),
    stopMcap: z.number().positive().optional(),
    disclosure: DisclosureSchema,
    relatedReports: z.array(z.string().min(1).max(120)).max(10).default([]),
    tags: z.array(z.string().min(1).max(40)).max(10).default([]),
    isHistorical: z.boolean().default(false),
    priceSource: PriceSourceSchema.default("auto"),
    /** 优选交易对（创建/迁移时记录，取价与 K 线优先用它，避免选到同名代币的池子） */
    pairAddress: z
      .string()
      .regex(/^[0-9a-zA-Z]{20,80}$/)
      .optional(),
  })
  .superRefine((call, ctx) => {
    /* 历史记录专属白名单：unknown 持仓状态 */
    if (call.disclosure.position === "unknown" && !call.isHistorical) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["disclosure", "position"],
        message: 'position "unknown" 仅限历史记录（isHistorical=true）使用',
      });
    }
    /* 英文译文必须与中文原文一一对应（否则前台无法按下标对齐显示） */
    if (call.catalystsEn && call.catalystsEn.length !== call.catalysts.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["catalystsEn"],
        message: "catalystsEn 条数必须与 catalysts 一致",
      });
    }
    if (call.risksEn && call.risksEn.length !== call.risks.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["risksEn"],
        message: "risksEn 条数必须与 risks 一致",
      });
    }
    if (call.successCriteriaEn && !call.successCriteria) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["successCriteriaEn"],
        message: "没有中文成功标准时不应有英文译文",
      });
    }
  });

export type Call = z.infer<typeof CallSchema>;

/* ---------- Update（只追加） ---------- */

export const UpdateSchema = z.object({
  callId: z.string().min(1),
  at: MinuteIsoSchema,
  type: UpdateTypeSchema,
  content: z.string().min(1).max(4000),
  /** 英文译文（可选，自动生成） */
  contentEn: z.string().min(1).max(4000).optional(),
  priceAt: z.number().positive().optional(),
  mcapAt: z.number().positive().optional(),
  positionAction: z.enum(POSITION_ACTIONS).optional(),
});
export type CallUpdate = z.infer<typeof UpdateSchema>;

/* ---------- Outcome（复盘，一次） ---------- */

export const OutcomeSchema = z.object({
  callId: z.string().min(1),
  closedAt: MinuteIsoSchema,
  verdict: VerdictSchema,
  priceAtClose: z.number().positive(),
  mcapAtClose: z.number().positive(),
  maxMcapAfterCall: z.number().positive(),
  minMcapAfterCall: z.number().positive(),
  returnAtClose: z.number(),
  /** 峰谷最大跌幅 %（0–100）；K 线不可用时为 null——null 表示「未知」，0 表示「从未跌破峰值」 */
  maxDrawdown: z.number().nullable(),
  invalidationTriggered: z.boolean(),
  lessons: z.string().min(1).max(4000),
  /** 英文译文（可选，自动生成） */
  lessonsEn: z.string().min(1).max(4000).optional(),
  mistakeType: z.enum(MISTAKE_TYPES).optional(),
  priceSource: PriceSourceSchema.default("auto"),
});
export type Outcome = z.infer<typeof OutcomeSchema>;

/* ---------- 存储条目 ---------- */

export const CallRecordSchema = z.object({
  call: CallSchema,
  updates: z.array(UpdateSchema).default([]),
  outcome: OutcomeSchema.nullable().default(null),
});
export type CallRecord = z.infer<typeof CallRecordSchema>;

/** Call 中发布后锁定的字段（不可变性校验的清单依据）。
 *  stance（立场）不在此列：判断会随行情修正，经专门接口更新并自动留痕。 */
export const LOCKED_CALL_FIELDS = [
  "id",
  "chain",
  "tokenName",
  "symbol",
  "contractAddress",
  "calledAt",
  "priceAtCall",
  "mcapAtCall",
  "narrative",
  "thesis",
  "catalysts",
  "risks",
  "narrativeType",
  "horizon",
  "invalidation",
  "isHistorical",
] as const;
export type LockedCallField = (typeof LOCKED_CALL_FIELDS)[number];

/** Call 上允许补写的英文字段（不在锁定清单内：译文不是判断本身，允许事后生成/重生成） */
export const TRANSLATION_CALL_FIELDS = [
  "narrativeEn",
  "thesisEn",
  "catalystsEn",
  "risksEn",
  "invalidationEn",
  "successCriteriaEn",
] as const;
export type TranslationCallField = (typeof TRANSLATION_CALL_FIELDS)[number];

/**
 * 译文补丁：只允许写 *En 字段（数据层据此拒绝任何顺手改判断的行为）。
 * updates 用数组下标定位（updates 只追加，下标稳定）；outcome 仅在已复盘时可写。
 */
export interface TranslationPatch {
  call?: Partial<Pick<Call, TranslationCallField>>;
  updates?: Record<number, string>;
  outcome?: { lessonsEn?: string };
}

/** horizon → 判定 expired 的时长（毫秒） */
export const HORIZON_MS: Record<(typeof HORIZONS)[number], number> = {
  intraday: 1 * 86_400_000,
  days: 7 * 86_400_000,
  weeks: 30 * 86_400_000,
  months: 180 * 86_400_000,
};

/** 生成 call id：2026-11-20-xxxxx（slug 为用户自定义短名） */
export function makeCallId(dateIso: string, slug: string): string {
  const day = dateIso.slice(0, 10);
  const clean = slug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return `${day}-${clean || "call"}`;
}
