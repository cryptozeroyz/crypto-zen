"use client";

/**
 * RadarLogs.tsx —— 后台 Radar 数据管线状态页
 * 红绿灯（最近一次成功采集距今年龄）+ 数据量 + 最近 20 条采集日志 + 最近告警。
 * 每 30 秒自动刷新。
 */

import { useCallback, useEffect, useState } from "react";

interface LogRow {
  id: number;
  source: string;
  items: number;
  ok: number;
  error: string | null;
  duration_ms: number | null;
  ran_at: string;
}
interface PushRow {
  id: number;
  kind: string;
  target: string;
  status: string;
  error: string | null;
  sent_at: string;
}
interface Payload {
  ok: boolean;
  health: { lastOkIngestAt: number | null; ageSec: number | null; healthy: boolean };
  counts: { tokens: number; snapshots: number };
  logs: LogRow[];
  pushes: PushRow[];
}

const SOURCE_LABEL: Record<string, string> = {
  "dex-feeds": "Dex 发现流",
  "dex-quotes": "Dex 行情快照",
  "gecko-trending": "Gecko 热门池",
  cleanup: "过期清理",
  classify: "AI 分类",
  heat: "热度计算",
  "ai-content": "AI 内容生成",
  "brief-push": "简报推送",
};

function fmtAge(sec: number | null): string {
  if (sec === null) return "从未成功";
  if (sec < 60) return `${sec} 秒前`;
  if (sec < 3600) return `${Math.floor(sec / 60)} 分钟前`;
  return `${Math.floor(sec / 3600)} 小时前`;
}

export default function RadarLogs() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [contentBusy, setContentBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/radar/logs", { cache: "no-store" });
      const j = (await res.json()) as Payload;
      if (!j.ok) throw new Error("加载失败");
      setData(j);
      setError("");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  if (error) return <p className="text-sm text-red-600">加载失败：{error}</p>;
  if (!data) return <p className="text-sm text-muted">加载中…</p>;

  const { health, counts, logs, pushes } = data;
  const light = health.healthy ? "bg-emerald-500" : health.ageSec !== null && health.ageSec < 45 * 60 ? "bg-amber-500" : "bg-red-500";
  const lightText = health.healthy
    ? "采集正常"
    : health.ageSec !== null && health.ageSec < 45 * 60
      ? "采集延迟"
      : "采集异常";

  const runContent = async (action: "generate-brief" | "push-brief") => {
    setContentBusy(action);
    try {
      const res = await fetch("/api/admin/radar/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || j.detail || "操作失败");
      alert(
        action === "generate-brief"
          ? `已生成：摘要 ${j.summaries?.generated ?? 0} 篇 + 今日简报（${j.brief?.tokens ?? 0} tokens）`
          : `推送结果：${j.detail}`
      );
      await load();
    } catch (e) {
      alert(String(e instanceof Error ? e.message : e));
    } finally {
      setContentBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* 内容管线（每日 08:00 自动生成 / 08:30 自动推送，此处可手动补发） */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white/60 px-4 py-3">
        <span className="text-sm font-bold text-heading">内容管线</span>
        <span className="text-[11px] text-muted">每日 08:00 生成摘要+简报，08:30 推送 Telegram；失败时可在此手动补：</span>
        <button
          type="button"
          disabled={contentBusy !== null}
          onClick={() => runContent("generate-brief")}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-heading transition-colors hover:border-heading disabled:opacity-50"
        >
          {contentBusy === "generate-brief" ? "生成中…（约 1 分钟）" : "立即生成今日内容"}
        </button>
        <button
          type="button"
          disabled={contentBusy !== null}
          onClick={() => runContent("push-brief")}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-heading transition-colors hover:border-heading disabled:opacity-50"
        >
          {contentBusy === "push-brief" ? "推送中…" : "立即推送简报"}
        </button>
      </div>

      {/* 状态卡 */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-white/60 p-5">
          <div className="flex items-center gap-2.5">
            <span className={`inline-block h-3 w-3 rounded-full ${light}`} aria-hidden />
            <span className="text-lg font-bold text-heading">{lightText}</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            最近一次成功采集：{fmtAge(health.ageSec)}
            {health.lastOkIngestAt
              ? `（${new Date(health.lastOkIngestAt * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })} UTC+8）`
              : ""}
          </p>
          <p className="mt-1 text-[11px] text-muted">每 15 分钟自动采集一次；超过 20 分钟无成功记录即亮红灯。</p>
        </div>
        <div className="rounded-xl border border-line bg-white/60 p-5">
          <p className="text-2xl font-bold tabular-nums text-heading">{counts.tokens}</p>
          <p className="mt-1 text-xs text-muted">已发现代币</p>
        </div>
        <div className="rounded-xl border border-line bg-white/60 p-5">
          <p className="text-2xl font-bold tabular-nums text-heading">{counts.snapshots}</p>
          <p className="mt-1 text-xs text-muted">行情快照（保留 30 天）</p>
        </div>
      </div>

      {/* 采集日志 */}
      <section>
        <h2 className="text-sm font-bold text-heading">最近采集记录</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-black/[0.03] text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">时间 (UTC+8)</th>
                <th className="px-3 py-2 font-medium">来源</th>
                <th className="px-3 py-2 font-medium">结果</th>
                <th className="px-3 py-2 font-medium text-right">条数</th>
                <th className="px-3 py-2 font-medium text-right">耗时</th>
                <th className="px-3 py-2 font-medium">错误</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-line/60">
                  <td className="px-3 py-2 tabular-nums text-muted">
                    {new Date(l.ran_at + "Z").toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })}
                  </td>
                  <td className="px-3 py-2 text-heading">{SOURCE_LABEL[l.source] ?? l.source}</td>
                  <td className="px-3 py-2">
                    {l.ok ? (
                      <span className="text-emerald-600">成功</span>
                    ) : (
                      <span className="text-red-600">失败</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{l.items}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted">
                    {l.duration_ms != null ? `${(l.duration_ms / 1000).toFixed(1)}s` : "—"}
                  </td>
                  <td className="max-w-[220px] truncate px-3 py-2 text-red-500" title={l.error ?? ""}>
                    {l.error ?? ""}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-muted">
                    还没有采集记录——等待第一次 cron 触发（每 15 分钟一次）
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 告警记录 */}
      {pushes.length > 0 && (
        <section>
          <h2 className="text-sm font-bold text-heading">最近告警</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {pushes.map((p) => (
              <li key={p.id} className="rounded-lg border border-line bg-white/60 px-3 py-2">
                <span className={p.status === "ok" ? "text-emerald-600" : "text-red-600"}>
                  {p.status === "ok" ? "已发送" : "发送失败"}
                </span>
                <span className="ml-2 text-muted">
                  {new Date(p.sent_at + "Z").toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })}
                </span>
                {p.error && <span className="ml-2 text-red-500">{p.error}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
