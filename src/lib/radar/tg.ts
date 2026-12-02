/**
 * tg.ts —— Telegram 推送（阶段 1 仅管理员告警；频道简报在阶段 4 复用此模块）
 * 未配置 TG_BOT_TOKEN / TG_ADMIN_CHAT_ID 时优雅降级为日志，不影响采集。
 */

import type Database from "better-sqlite3";

async function sendMessage(chatId: string, text: string): Promise<void> {
  const token = process.env.TG_BOT_TOKEN;
  if (!token) throw new Error("TG_BOT_TOKEN 未配置");
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Telegram ${res.status}: ${body.slice(0, 200)}`);
  }
}

/** 给管理员的告警（采集连续失败等）；失败只记日志，绝不抛出阻断管线 */
export async function sendAdminAlert(db: Database.Database, text: string): Promise<boolean> {
  const chatId = process.env.TG_ADMIN_CHAT_ID;
  const log = db.prepare(
    "INSERT INTO push_log (kind, target, ref_id, status, error) VALUES (?, ?, ?, ?, ?)"
  );
  if (!process.env.TG_BOT_TOKEN || !chatId) {
    console.warn("[radar] TG 告警未配置（TG_BOT_TOKEN/TG_ADMIN_CHAT_ID），内容：", text);
    log.run("admin-alert", "admin", null, "failed", "TG 未配置");
    return false;
  }
  try {
    await sendMessage(chatId, `【MemeRadar】${text}`);
    log.run("admin-alert", "admin", null, "ok", null);
    return true;
  } catch (e) {
    console.error("[radar] TG 告警发送失败:", e);
    log.run("admin-alert", "admin", null, "failed", String(e).slice(0, 200));
    return false;
  }
}
