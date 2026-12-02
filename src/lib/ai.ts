/**
 * ai.ts —— 全站统一的 LLM 客户端（DeepTime API 网关）
 * 接入依据：https://console.deeptimetoken.com/docs/ai.json（2026-12-02 获取）
 * - OpenAI 兼容协议：POST {BASE}/v1/chat/completions，Bearer 用户 API Key
 * - 密钥只从服务端环境变量读取（DEEPTIME_API_KEY），绝不进前端/日志
 * - 超时 + 有界重试：网络错误/429/5xx 指数退避最多 2 次；4xx（鉴权/参数）不重试
 * - 默认模型 deepseek-v4.1-flash-1017（可用 DEEPTIME_MODEL 覆盖；
 *   你的 Key 实际可用模型以 GET /v1/models 返回为准）
 */

const BASE_URL = "https://tokenapi.deeptimetoken.com";
const DEFAULT_MODEL = "deepseek-v4.1-flash-1017";
const MAX_RETRIES = 2;

/** 供应商解析：优先 DeepTime；仅在未配置 DEEPTIME_API_KEY 时临时回退旧 DeepSeek 直连
 * （保证迁移期现有 AI 功能不中断；配上 DEEPTIME_API_KEY 后自动全部切到 DeepTime） */
interface Provider {
  name: "deeptime" | "deepseek-legacy";
  url: string;
  key: string;
  model: string;
}

function resolveProvider(): Provider | null {
  if (process.env.DEEPTIME_API_KEY) {
    return {
      name: "deeptime",
      url: `${BASE_URL}/v1/chat/completions`,
      key: process.env.DEEPTIME_API_KEY,
      model: process.env.DEEPTIME_MODEL || DEFAULT_MODEL,
    };
  }
  if (process.env.DEEPSEEK_API_KEY) {
    return {
      name: "deepseek-legacy",
      url: "https://api.deepseek.com/chat/completions",
      key: process.env.DEEPSEEK_API_KEY,
      model: "deepseek-chat",
    };
  }
  return null;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  messages: ChatMessage[];
  temperature?: number;
  /** true → response_format: { type: "json_object" } */
  json?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
  /** 深度思考模式（默认关闭：翻译/分类/复盘等任务不需要推理过程，关掉省 token 降延迟；
   *  仅 DeepTime 供应商支持该参数） */
  thinking?: boolean;
}

export interface ChatResult {
  content: string;
  model: string;
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null;
}

/** 是否已配置可用的 AI 供应商（各调用点据此决定降级策略） */
export function aiConfigured(): boolean {
  return resolveProvider() !== null;
}

/** 当前生效的供应商与模型（deeptime / deepseek-legacy 迁移期回退） */
export function aiModel(): string {
  return resolveProvider()?.model ?? DEFAULT_MODEL;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 可重试错误：网络层异常、HTTP 429、5xx */
class RetryableError extends Error {}

export async function chatCompletion(opts: ChatOptions): Promise<ChatResult> {
  const provider = resolveProvider();
  if (!provider) throw new Error("未配置 DEEPTIME_API_KEY");

  const body = JSON.stringify({
    model: provider.model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.3,
    ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
    /* DeepTime 的 V4.1 系模型默认开思考模式（reasoning 计费且占输出预算），默认显式关闭 */
    ...(provider.name === "deeptime" && !opts.thinking
      ? { thinking: { type: "disabled" } }
      : {}),
    stream: false,
  });
  const timeoutMs = opts.timeoutMs ?? 90_000;

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      /* 指数退避 + 抖动：1s、2s 量级，避免雷击 */
      await sleep(500 * 2 ** attempt + Math.floor(Math.random() * 250));
    }
    try {
      const res = await fetch(provider.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.key}`,
        },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429 || res.status >= 500) {
        throw new RetryableError(`AI HTTP ${res.status}`);
      }
      if (!res.ok) {
        /* 4xx：鉴权/参数问题，重试无意义 */
        const detail = await res.text().catch(() => "");
        throw new Error(`AI HTTP ${res.status}: ${detail.slice(0, 200)}`);
      }
      const json = await res.json();
      const content = json?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        throw new RetryableError("AI 返回为空");
      }
      return {
        content: content.trim(),
        model: typeof json?.model === "string" ? json.model : provider.model,
        usage: json?.usage ?? null,
      };
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      const retryable =
        e instanceof RetryableError ||
        (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError" || e instanceof TypeError));
      if (!retryable || attempt === MAX_RETRIES) break;
    }
  }
  throw lastError ?? new Error("AI 调用失败");
}
