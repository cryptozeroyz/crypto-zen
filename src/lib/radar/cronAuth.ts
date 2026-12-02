/**
 * cronAuth.ts —— cron 路由的访问控制（纯函数，可单测）
 * 双重要求（SECURITY.md §4）：
 *   1. Authorization: Bearer $RADAR_CRON_SECRET（常量时间比较）
 *   2. 仅本机来源：经 Nginx 的公网请求必带 x-forwarded-for / x-real-ip → 返回 404 隐藏路由存在性；
 *      crontab 里的 curl 直连 127.0.0.1:3000，不带这些头 → 放行进入 Bearer 校验。
 */

import { NextResponse } from "next/server";
import crypto from "node:crypto";

type HeaderGetter = { get(name: string): string | null };

function isLoopback(ip: string): boolean {
  return ip === "127.0.0.1" || ip === "::1" || ip === "localhost" || ip === "::ffff:127.0.0.1";
}

/** 请求是否来自本机（无代理头，或代理头指向回环地址） */
export function isLocalRequest(headers: HeaderGetter): boolean {
  const xff = headers.get("x-forwarded-for");
  const xri = headers.get("x-real-ip");
  if (!xff && !xri) return true; // 直连 node 端口（本机 curl）
  const first = (xff?.split(",")[0] ?? xri ?? "").trim();
  return isLoopback(first);
}

/** Bearer 校验（常量时间比较，防时序侧信道） */
export function bearerOk(headers: HeaderGetter, secret: string | undefined): boolean {
  if (!secret || secret.length < 16) return false; // 未配置或过短一律拒绝
  const auth = headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/.exec(auth);
  if (!m) return false;
  const a = Buffer.from(m[1]);
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** cron 路由门卫：通过返回 null，否则返回应直接响应的 NextResponse */
export function cronGuard(req: Request): NextResponse | null {
  if (!isLocalRequest(req.headers)) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  if (!bearerOk(req.headers, process.env.RADAR_CRON_SECRET)) {
    console.warn("[radar] cron 鉴权失败：", req.url);
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }
  return null;
}
