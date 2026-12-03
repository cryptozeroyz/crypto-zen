/**
 * /api/radar/cron/social —— 社交采集定时入口（每 30 分钟）
 * 鉴权同 ingest（本机 + Bearer）；与市场数据管线完全隔离。
 */

import { NextResponse } from "next/server";
import { radarDb } from "@/lib/radar/db";
import { cronGuard } from "@/lib/radar/cronAuth";
import { runSocialCollect } from "@/lib/radar/social";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const deny = cronGuard(req);
  if (deny) return deny;
  if ((process.env.SOCIAL_ENGINE_ENABLED ?? "true") === "false") {
    return NextResponse.json({ ok: true, disabled: true });
  }
  try {
    const stats = await runSocialCollect(radarDb());
    return NextResponse.json({ ok: true, ...stats });
  } catch (e) {
    console.error("[radar] social collect 未捕获异常:", e);
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 });
  }
}
