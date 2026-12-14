/**
 * storage.test.ts —— 存储适配层的红线测试（2026-12 安全整改）
 * 覆盖：
 * - 生产环境缺 GitHub 凭证时拒绝本地写入（fail-closed），且不落盘；
 * - 公开读走 60s 数据缓存、后台读保持 no-store；
 * - GitHub 读取失败（403 / 网络异常）时回退部署产物里的本地副本，本地也没有才抛。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import {
  getAdapterName,
  assertWritableAdapter,
  readTextFileCached,
  readTextFileFresh,
  saveTextFile,
} from "@/lib/storage";

const ENV_KEYS = ["GITHUB_TOKEN", "GITHUB_REPO", "NODE_ENV"] as const;
const saved: Record<string, string | undefined> = {};
/** Next 的类型把 NODE_ENV 声明为只读，测试需要改写它 → 用可写别名 */
const env = process.env as Record<string, string | undefined>;

beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = env[k];
  vi.unstubAllGlobals();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete env[k];
    else env[k] = saved[k];
  }
  vi.unstubAllGlobals();
});

function useGithub() {
  env.GITHUB_TOKEN = "test-token";
  env.GITHUB_REPO = "owner/repo";
}

function useLocal() {
  delete env.GITHUB_TOKEN;
  delete env.GITHUB_REPO;
}

/** 模拟 GitHub Contents API 的成功响应 */
function stubOk(body: string) {
  const fn = vi.fn(async (_url: string, _init?: unknown) => ({
    status: 200,
    ok: true,
    json: async () => ({ content: Buffer.from(body, "utf8").toString("base64") }),
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("适配器判定", () => {
  it("缺凭证时为 local，两者齐全时为 github", () => {
    useLocal();
    expect(getAdapterName()).toBe("local");
    useGithub();
    expect(getAdapterName()).toBe("github");
  });
});

describe("写入 fail-closed", () => {
  it("生产环境缺凭证 → 拒绝写入", () => {
    useLocal();
    env.NODE_ENV = "production";
    expect(() => assertWritableAdapter()).toThrow(/拒绝本地写入/);
  });

  it("生产环境凭证齐全 → 放行", () => {
    useGithub();
    env.NODE_ENV = "production";
    expect(() => assertWritableAdapter()).not.toThrow();
  });

  it("非生产环境缺凭证 → 保留 local 兜底", () => {
    useLocal();
    env.NODE_ENV = "test";
    expect(() => assertWritableAdapter()).not.toThrow();
  });

  it("生产环境缺凭证时 saveTextFile 抛错且不落盘", async () => {
    useLocal();
    env.NODE_ENV = "production";
    const rel = "content/__should_not_exist__.json";
    const abs = path.join(process.cwd(), rel);
    await expect(saveTextFile(rel, '{"x":1}')).rejects.toThrow(/拒绝本地写入/);
    expect(fs.existsSync(abs)).toBe(false);
  });
});

describe("读取分档", () => {
  it("公开读使用 60s 数据缓存", async () => {
    useGithub();
    const fn = stubOk('{"ok":true}');
    await expect(readTextFileCached("content/any.json")).resolves.toBe('{"ok":true}');
    const init = fn.mock.calls[0][1] as { next?: { revalidate?: number } };
    expect(init.next?.revalidate).toBe(60);
  });

  it("后台读保持 no-store", async () => {
    useGithub();
    const fn = stubOk("{}");
    await readTextFileFresh("content/any.json");
    const init = fn.mock.calls[0][1] as { cache?: string };
    expect(init.cache).toBe("no-store");
  });
});

describe("读取降级", () => {
  it("GitHub 返回 403 → 回退本地部署副本", async () => {
    useGithub();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 403, ok: false, json: async () => ({}) }))
    );
    const local = fs.readFileSync(path.join(process.cwd(), "content/calls.json"), "utf8");
    await expect(readTextFileCached("content/calls.json")).resolves.toBe(local);
  });

  it("网络异常 → 回退本地部署副本", async () => {
    useGithub();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      })
    );
    const local = fs.readFileSync(path.join(process.cwd(), "content/calls.json"), "utf8");
    await expect(readTextFileCached("content/calls.json")).resolves.toBe(local);
  });

  it("404 → 返回 null（不回退、不抛错）", async () => {
    useGithub();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 404, ok: false, json: async () => ({}) }))
    );
    await expect(readTextFileCached("content/__missing__.json")).resolves.toBeNull();
  });

  it("GitHub 失败且本地也没有 → 抛错", async () => {
    useGithub();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 500, ok: false, json: async () => ({}) }))
    );
    await expect(readTextFileCached("content/__missing__.json")).rejects.toThrow(
      /GitHub API 读取失败/
    );
  });

  it("local 模式不触网", async () => {
    useLocal();
    const fn = vi.fn();
    vi.stubGlobal("fetch", fn);
    const local = fs.readFileSync(path.join(process.cwd(), "content/calls.json"), "utf8");
    await expect(readTextFileCached("content/calls.json")).resolves.toBe(local);
    expect(fn).not.toHaveBeenCalled();
  });
});
