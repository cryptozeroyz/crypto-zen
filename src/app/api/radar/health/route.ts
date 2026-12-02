/**
 * /api/radar/health —— 公开健康检查（uptime 监控用）
 * 返回最近一次成功采集的时间；超过 20 分钟无成功采集视为不健康。
 */

import { NextResponse } from "next/server";
import { radarDb, lastOkIngestAt, recentIngestLogs } from "@/lib/radar/db";
import { RateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = new RateLimiter(30, 0.5); // 每 IP 30 次起步，0.5/s 回填

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const retryAfter = limiter.check(ip);
  if (retryAfter !== null) {
    return NextResponse.json(
      { ok: false, message: "rate limited" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }
  try {
    const last = lastOkIngestAt(radarDb());
    const now = Math.floor(Date.now() / 1000);
    const ageSec = last === null ? null : now - last;
    const healthy = ageSec !== null && ageSec < 20 * 60;
    /* 最近一次各来源状态（不含错误细节，避免暴露内部信息） */
    const sources: Record<string, boolean> = {};
    for (const row of recentIngestLogs(radarDb(), 12)) {
      if (!(row.source in sources)) sources[row.source] = row.ok === 1;
    }
    return NextResponse.json(
      { ok: healthy, lastOkIngestAt: last, ageSec, sources },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    return NextResponse.json({ ok: false, error: "db unavailable" }, { status: 500 });
  }
}
