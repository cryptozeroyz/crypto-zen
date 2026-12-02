/**
 * ai.ts（DeepTime 统一客户端）单元测试
 * 覆盖：供应商选择（DeepTime 优先 / 旧 DeepSeek 迁移期回退）、请求形状、
 * 有界重试（429 重试后成功、4xx 不重试、重试上限）、空响应处理
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { aiConfigured, aiModel, chatCompletion } from "@/lib/ai";

const okBody = {
  choices: [{ message: { role: "assistant", content: "hello" } }],
  model: "deepseek-v4.1-flash-1017",
  usage: { total_tokens: 5 },
};

function mockRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.DEEPTIME_API_KEY;
  delete process.env.DEEPTIME_MODEL;
  delete process.env.DEEPSEEK_API_KEY;
});

describe("provider 选择", () => {
  it("无任何 Key → 未配置", () => {
    expect(aiConfigured()).toBe(false);
  });
  it("只有旧 DEEPSEEK_API_KEY → 迁移期回退（功能不中断）", () => {
    process.env.DEEPSEEK_API_KEY = "legacy";
    expect(aiConfigured()).toBe(true);
    expect(aiModel()).toBe("deepseek-chat");
  });
  it("DEEPTIME_API_KEY 优先于旧 Key", () => {
    process.env.DEEPSEEK_API_KEY = "legacy";
    process.env.DEEPTIME_API_KEY = "new";
    expect(aiModel()).toBe("deepseek-v4.1-flash-1017");
  });
  it("DEEPTIME_MODEL 可覆盖默认模型", () => {
    process.env.DEEPTIME_API_KEY = "new";
    process.env.DEEPTIME_MODEL = "kimi-k3";
    expect(aiModel()).toBe("kimi-k3");
  });
});

describe("chatCompletion", () => {
  it("请求形状：DeepTime URL + Bearer + json 模式", async () => {
    process.env.DEEPTIME_API_KEY = "sk-test";
    const spy = vi.fn(async () => mockRes(200, okBody));
    vi.stubGlobal("fetch", spy);
    const r = await chatCompletion({ messages: [{ role: "user", content: "hi" }], json: true });
    expect(r.content).toBe("hello");
    expect(r.usage?.total_tokens).toBe(5);
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://tokenapi.deeptimetoken.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("deepseek-v4.1-flash-1017");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.thinking).toEqual({ type: "disabled" }); // V4.1 默认思考模式，显式关闭
    expect(body.stream).toBe(false);
  });

  it("旧 Key 回退时打到 DeepSeek 直连", async () => {
    process.env.DEEPSEEK_API_KEY = "legacy";
    const spy = vi.fn(async () => mockRes(200, okBody));
    vi.stubGlobal("fetch", spy);
    await chatCompletion({ messages: [{ role: "user", content: "hi" }] });
    const [url2, init2] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url2).toBe("https://api.deepseek.com/chat/completions");
    expect(JSON.parse(String(init2.body)).thinking).toBeUndefined(); // 旧通道不带 thinking 参数
  });

  it("429 重试后成功（共 2 次请求）", async () => {
    process.env.DEEPTIME_API_KEY = "sk-test";
    const spy = vi
      .fn()
      .mockResolvedValueOnce(mockRes(429, {}))
      .mockResolvedValueOnce(mockRes(200, okBody));
    vi.stubGlobal("fetch", spy);
    const r = await chatCompletion({ messages: [{ role: "user", content: "hi" }] });
    expect(r.content).toBe("hello");
    expect(spy).toHaveBeenCalledTimes(2);
  }, 15000);

  it("401 不重试，直接报错", async () => {
    process.env.DEEPTIME_API_KEY = "bad";
    const spy = vi.fn(async () => mockRes(401, { error: "invalid key" }));
    vi.stubGlobal("fetch", spy);
    await expect(chatCompletion({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow("401");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("持续 500 → 最多 1+2 次请求后放弃", async () => {
    process.env.DEEPTIME_API_KEY = "sk-test";
    const spy = vi.fn(async () => mockRes(500, {}));
    vi.stubGlobal("fetch", spy);
    await expect(chatCompletion({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow("500");
    expect(spy).toHaveBeenCalledTimes(3);
  }, 15000);

  it("空内容视为可重试错误", async () => {
    process.env.DEEPTIME_API_KEY = "sk-test";
    const spy = vi
      .fn()
      .mockResolvedValueOnce(mockRes(200, { choices: [{ message: { content: "" } }] }))
      .mockResolvedValueOnce(mockRes(200, okBody));
    vi.stubGlobal("fetch", spy);
    const r = await chatCompletion({ messages: [{ role: "user", content: "hi" }] });
    expect(r.content).toBe("hello");
    expect(spy).toHaveBeenCalledTimes(2);
  }, 15000);
});
