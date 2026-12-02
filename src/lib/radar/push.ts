/**
 * push.ts —— 每日简报的 Telegram 推送编排
 * 08:30 由 cron 触发：读当日中英简报 → 各推一条到频道（未配置频道则降级管理员私聊）。
 * 简报缺失时推送「延迟说明」而非沉默（阶段 4 验收 #2），并告警管理员。
 */

import type Database from "better-sqlite3";
import { pushToChannel, sendAdminAlert } from "./tg";
import { siteConfig } from "@/lib/siteConfig";

const TG_LIMIT = 4000; // Telegram 单条上限 4096，留余量

function compose(lang: "en" | "zh", date: string, content: string): string {
  const url = `${siteConfig.url}/${lang}/radar/briefs/${date}`;
  const head =
    lang === "en"
      ? `📡 MemeRadar Daily Brief — ${date}\n\n`
      : `📡 MemeRadar 每日简报 — ${date}\n\n`;
  const tail = `\n\n${lang === "en" ? "Full brief with data sources" : "完整简报与数据来源"}: ${url}`;
  const budget = TG_LIMIT - head.length - tail.length - 20;
  const body = content.length > budget ? content.slice(0, budget).trimEnd() + "…" : content;
  return head + body + tail;
}

export interface PushResult {
  pushed: boolean;
  delayed?: boolean;
  detail: string;
}

export async function pushDailyBrief(db: Database.Database): Promise<PushResult> {
  const date = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  const rows = db
    .prepare(
      "SELECT lang, content FROM ai_contents WHERE kind = 'brief' AND brief_date = ? ORDER BY lang"
    )
    .all(date) as { lang: string; content: string }[];

  if (rows.length === 0) {
    /* 简报缺失：发延迟说明而非沉默，并告警管理员排查 */
    await pushToChannel(
      db,
      `📡 MemeRadar Daily Brief — ${date}\n\nToday's brief is delayed (generation issue). We'll update shortly.\n今日简报生成延迟，稍后补发。\n\nhttps://cryptozen.fun/en/radar/briefs`,
      date
    );
    await sendAdminAlert(db, `今日（${date}）简报在推送时点不存在，已发延迟说明。请检查 08:00 的 generate 任务日志。`);
    return { pushed: false, delayed: true, detail: "brief missing, delay notice sent" };
  }

  let ok = 0;
  for (const row of rows) {
    const lang = row.lang === "en" ? "en" : "zh";
    if (await pushToChannel(db, compose(lang, date, row.content), `${date}:${lang}`)) ok++;
  }
  return { pushed: ok > 0, detail: `${ok}/${rows.length} pushed` };
}
