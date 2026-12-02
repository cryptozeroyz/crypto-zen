/**
 * /api/radar/cron/ingest —— 采集管线的定时入口（每 15 分钟由系统 crontab 触发）
 * 鉴权：本机 + Bearer（见 cronAuth.ts）。响应各数据源采集统计。
 */

import { NextResponse } from "next/server";
import { radarDb } from "@/lib/radar/db";
import { ingestOnce } from "@/lib/radar/ingest";
import { cronGuard } from "@/lib/radar/cronAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const deny = cronGuard(req);
  if (deny) return deny;
  try {
    const stats = await ingestOnce(radarDb());
    const allOk = Object.values(stats.sources).every((s) => s.ok);
    return NextResponse.json({ ok: allOk, ...stats });
  } catch (e) {
    console.error("[radar] ingest 未捕获异常:", e);
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 });
  }
}
