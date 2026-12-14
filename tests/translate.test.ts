/**
 * translate.ts 单元测试
 * 覆盖：frontmatter 只翻 title/excerpt、正文分段并发上限、总预算硬超时、
 * AI 报错原样抛出、AI 未配置时回退 MyMemory
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => ({
  chatCompletion: vi.fn(),
  aiConfigured: vi.fn(() => true),
}));

vi.mock("@/lib/ai", () => ({
  aiConfigured: mocks.aiConfigured,
  chatCompletion: mocks.chatCompletion,
}));

import { translateMarkdown, translateText, TranslateTimeoutError } from "@/lib/translate";

const RAW = [
  "---",
  'title: "中文标题"',
  'date: "2026-12-01"',
  'category: "research"',
  'excerpt: "中文摘要"',
  "tags:",
  '  - "盘面观察"',
  "tokens:",
  '  - "HEY"',
  "draft: false",
  "---",
  "",
  "第一段中文内容。",
  "",
  "第二段中文内容。",
  "",
].join("\n");

beforeEach(() => {
  mocks.aiConfigured.mockReturnValue(true);
  mocks.chatCompletion.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("translateMarkdown（AI）", () => {
  it("只翻译 title/excerpt，其余 frontmatter 字段保持不变", async () => {
    mocks.chatCompletion.mockImplementation(
      async (opts: { messages: { role: string; content: string }[] }) => {
        const user = opts.messages[opts.messages.length - 1].content;
        return { content: `EN(${user})`, model: "m", usage: null };
      }
    );
    const out = await translateMarkdown(RAW);
    expect(out).toContain('title: "EN(中文标题)"');
    expect(out).toContain('excerpt: "EN(中文摘要)"');
    expect(out).toContain('date: "2026-12-01"');
    expect(out).toContain('category: "research"');
    expect(out).toContain('  - "盘面观察"');
    expect(out).toContain('  - "HEY"');
    expect(out).toContain("draft: false");
    expect(out).toContain("EN(第一段中文内容。");
    expect(out).toContain("第二段中文内容。");
  });

  it("正文分段并发不超过上限", async () => {
    const para = "中".repeat(2000);
    const raw = [
      "---",
      'title: "t"',
      'date: "2026-12-01"',
      "---",
      "",
      para,
      "",
      para,
      "",
      para,
      "",
      para,
      "",
    ].join("\n");
    let inFlight = 0;
    let maxInFlight = 0;
    mocks.chatCompletion.mockImplementation(async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight--;
      return { content: "EN", model: "m", usage: null };
    });
    await translateMarkdown(raw, { concurrency: 2 });
    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(maxInFlight).toBeGreaterThan(1);
  });

  it("AI 卡死时按总预算硬超时", async () => {
    mocks.chatCompletion.mockImplementation(() => new Promise(() => {}));
    await expect(
      translateMarkdown(RAW, { budgetMs: 80, callTimeoutMs: 50 })
    ).rejects.toBeInstanceOf(TranslateTimeoutError);
  });

  it("AI 报错时原样抛出（不吞错）", async () => {
    mocks.chatCompletion.mockRejectedValue(new Error("AI HTTP 401"));
    await expect(translateMarkdown(RAW)).rejects.toThrow("AI HTTP 401");
  });
});

describe("translateText", () => {
  it("AI 已配置时走 AI", async () => {
    mocks.chatCompletion.mockResolvedValue({ content: "hello", model: "m", usage: null });
    const out = await translateText("你好");
    expect(out).toBe("hello");
  });

  it("AI 未配置时走 MyMemory，且不调用 AI", async () => {
    mocks.aiConfigured.mockReturnValue(false);
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      json: async () => ({ responseStatus: 200, responseData: { translatedText: "hello" } }),
    }));
    vi.stubGlobal("fetch", fetchSpy);
    const out = await translateText("你好");
    expect(out).toBe("hello");
    expect(mocks.chatCompletion).not.toHaveBeenCalled();
    expect(String(fetchSpy.mock.calls[0][0])).toContain("api.mymemory.translated.net");
  });
});
