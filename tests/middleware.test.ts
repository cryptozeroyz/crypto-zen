/**
 * middleware.ts 单元测试
 * 覆盖：语言前缀重定向的地址必须用访客真实 Host（反代后 nextUrl 指向内网）、
 * cookie/Accept-Language 判定、已带前缀与 /admin /api 不跳转
 */
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

function req(url: string, headers: Record<string, string> = {}) {
  return new NextRequest(new URL(url), { headers });
}

describe("middleware 语言重定向", () => {
  it("用 x-forwarded-host 重建跳转地址（nextUrl 指向内网时不跳内网）", () => {
    const res = middleware(
      req("https://localhost:3000/", {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "cryptozen.fun",
        "x-forwarded-proto": "https",
      })
    );
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://cryptozen.fun/zh");
  });

  it("没有转发头时回退到 Host（含端口）", () => {
    const res = middleware(req("http://localhost:3000/", { host: "example.com:8080" }));
    expect(res.headers.get("location")).toBe("http://example.com:8080/zh");
  });

  it("转发头为多级反代的列表时取第一个", () => {
    const res = middleware(
      req("https://localhost:3000/", {
        "x-forwarded-host": "cryptozen.fun, 10.0.0.1",
        "x-forwarded-proto": "https, http",
      })
    );
    expect(res.headers.get("location")).toBe("https://cryptozen.fun/zh");
  });

  it("Accept-Language 为英文时跳 /en", () => {
    const res = middleware(
      req("https://localhost:3000/", {
        host: "cryptozen.fun",
        "x-forwarded-proto": "https",
        "accept-language": "en-US,en;q=0.9",
      })
    );
    expect(res.headers.get("location")).toBe("https://cryptozen.fun/en");
  });

  it("已带语言前缀不跳转", () => {
    const res = middleware(req("https://cryptozen.fun/zh/writing", { host: "cryptozen.fun" }));
    expect(res.headers.get("location")).toBeNull();
  });

  it("/admin 与 /api 不跳转", () => {
    expect(middleware(req("https://cryptozen.fun/admin", { host: "cryptozen.fun" })).headers.get("location")).toBeNull();
    expect(middleware(req("https://cryptozen.fun/api/market", { host: "cryptozen.fun" })).headers.get("location")).toBeNull();
  });
});
