/**
 * /api/radar/cron/brief —— 每日内容管线入口
 *   ?step=generate  08:00（UTC+8）：Top 叙事摘要 + 当日简报（中英）
 *   ?step=push      08:30（UTC+8）：推送当日简报到 Telegram 频道
 * 鉴权同 ingest（本机 + Bearer）。token 用量写 ingest_log（成本核算）。
 */

import { NextResponse } from "next/server";
import { radarDb, logIngest } from "@/lib/radar/db";
import { cronGuard } from "@/lib/radar/cronAuth";
import { generateDailyBrief, generateTopSummaries } from "@/lib/radar/content";
import { pushDailyBrief } from "@/lib/radar/push";
import { sendAdminAlert } from "@/lib/radar/tg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const deny = cronGuard(req);
  if (deny) return deny;
  const step = new URL(req.url).searchParams.get("step") ?? "generate";
  const db = radarDb();
  const t0 = Date.now();

  if (step === "generate") {
    const out: Record<string, unknown> = { ok: true };
    let totalTokens = 0;
    try {
      const s = await generateTopSummaries(db);
      totalTokens += s.tokens;
      out.summaries = s;
    } catch (e) {
      out.summaries = { error: String(e).slice(0, 200) };
    }
    try {
      const b = await generateDailyBrief(db, Math.floor(Date.now() / 1000));
      totalTokens += b.tokens;
      out.brief = b;
    } catch (e) {
      out.brief = { error: String(e).slice(0, 200) };
      out.ok = false;
      await sendAdminAlert(db, `今日简报生成失败：${String(e).slice(0, 150)}。08:30 推送将发延迟说明。`);
    }
    logIngest(db, {
      source: "ai-content",
      items: totalTokens,
      ok: Boolean(out.ok),
      durationMs: Date.now() - t0,
    });
    return NextResponse.json(out);
  }

  if (step === "push") {
    const r = await pushDailyBrief(db);
    logIngest(db, { source: "brief-push", items: r.pushed ? 1 : 0, ok: r.pushed || Boolean(r.delayed), durationMs: Date.now() - t0 });
    return NextResponse.json({ ok: r.pushed || Boolean(r.delayed), ...r });
  }

  return NextResponse.json({ ok: false, message: "unknown step" }, { status: 400 });
}
