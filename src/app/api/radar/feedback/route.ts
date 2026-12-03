/**
 * /api/radar/feedback —— 用户反馈/分类纠错（批次 C）
 * 公开 POST：IP 限流（5 次/分钟）+ 长度与字符清洗；写入 feedback 表，后台处理。
 */

import { NextResponse } from "next/server";
import { radarDb } from "@/lib/radar/db";
import { sanitizeText } from "@/lib/radar/schema";
import { RateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = new RateLimiter(5, 5 / 60); // 5 次/分钟/IP
const KINDS = new Set(["classification", "data", "other"]);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const retryAfter = limiter.check(ip);
  if (retryAfter !== null) {
    return NextResponse.json(
      { ok: false, message: "rate limited" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }
  try {
    const body = (await req.json()) as {
      slug?: unknown; kind?: unknown; message?: unknown; contact?: unknown; tokenAddress?: unknown;
    };
    const message = sanitizeText(body.message, 1000);
    if (message.length < 5) {
      return NextResponse.json({ ok: false, message: "message too short" }, { status: 400 });
    }
    const kind = KINDS.has(String(body.kind)) ? String(body.kind) : "other";
    const slug = /^[a-z0-9-]{2,40}$/.test(String(body.slug ?? "")) ? String(body.slug) : null;
    const tokenAddress = /^[0-9a-zA-Z]{20,80}$/.test(String(body.tokenAddress ?? ""))
      ? String(body.tokenAddress)
      : null;
    const contact = sanitizeText(body.contact, 100) || null;

    radarDb()
      .prepare(
        "INSERT INTO feedback (kind, narrative_slug, token_address, message, contact) VALUES (?, ?, ?, ?, ?)"
      )
      .run(kind, slug, tokenAddress, message, contact);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, message: "bad request" }, { status: 400 });
  }
}
