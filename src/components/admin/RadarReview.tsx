"use client";

/**
 * RadarReview.tsx —— AI 分类审核队列
 * 列出置信度 0.3~0.6 的 AI 分类建议（≥0.6 已自动生效）：
 * 通过（生效并标记人工确认）/ 改判（换到别的叙事）/ 移除（不关联任何叙事）。
 */

import { useCallback, useEffect, useState } from "react";
import CopyCaButton from "@/components/dashboard/CopyCaButton";

interface QueueRow {
  token_id: number;
  narrative_id: number;
  relevance: number;
  created_at: string;
  symbol: string;
  token_name: string;
  chain: string;
  address: string;
  image_url: string | null;
  narrative_slug: string;
  narrative_name: string;
}
interface NarrativeOpt {
  id: number;
  slug: string;
  name_zh: string;
}
interface FeedbackRow {
  id: number;
  kind: string;
  narrative_slug: string | null;
  message: string;
  contact: string | null;
  created_at: string;
  resolved: number;
}
const KIND_ZH: Record<string, string> = { classification: "分类纠错", data: "数据问题", other: "其他" };

export default function RadarReview() {
  const [queue, setQueue] = useState<QueueRow[]>([]);
  const [narratives, setNarratives] = useState<NarrativeOpt[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [reassignTo, setReassignTo] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/radar/review", { cache: "no-store" });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "加载失败");
      setQueue(j.queue);
      setNarratives(j.narratives);
      setError("");
      const fr = await fetch("/api/admin/radar/feedback", { cache: "no-store" });
      const fj = await fr.json();
      if (fj.ok) setFeedback(fj.feedback);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (row: QueueRow, action: "approve" | "remove" | "reassign") => {
    const key = `${row.token_id}:${row.narrative_id}`;
    setBusyKey(key);
    try {
      const res = await fetch("/api/admin/radar/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          tokenId: row.token_id,
          narrativeId: row.narrative_id,
          newNarrativeId: action === "reassign" ? reassignTo[key] : undefined,
        }),
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "操作失败");
      await load();
    } catch (e) {
      alert(String(e instanceof Error ? e.message : e));
    } finally {
      setBusyKey("");
    }
  };

  if (loading) return <p className="text-sm text-muted">加载中…</p>;
  if (error) return <p className="text-sm text-red-600">加载失败：{error}</p>;

  const resolveFeedback = async (id: number) => {
    await fetch("/api/admin/radar/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve", id }),
    });
    setFeedback((f) => f.map((x) => (x.id === id ? { ...x, resolved: 1 } : x)));
  };

  const feedbackBlock = (
    <section className="mt-8">
      <h2 className="text-sm font-bold text-heading">用户反馈（{feedback.filter((f) => !f.resolved).length} 条未处理）</h2>
      {feedback.length === 0 ? (
        <p className="mt-3 rounded-xl border border-line bg-white/60 px-4 py-6 text-center text-xs text-muted">
          还没有用户反馈。前台每个叙事详情页底部有反馈入口。
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {feedback.map((f) => (
            <div key={f.id} className={`rounded-xl border px-4 py-3 ${f.resolved ? "border-line/50 opacity-60" : "border-line bg-white/60"}`}>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className={`rounded-full border px-2 py-px font-bold ${f.kind === "classification" ? "border-amber-400/60 text-amber-700" : "border-line text-muted"}`}>
                  {KIND_ZH[f.kind] ?? f.kind}
                </span>
                {f.narrative_slug && <span className="font-mono text-muted">@{f.narrative_slug}</span>}
                <span className="text-muted">
                  {new Date(f.created_at + "Z").toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })}
                </span>
                {f.contact && <span className="text-muted">联系：{f.contact}</span>}
                {!f.resolved ? (
                  <button
                    type="button"
                    onClick={() => resolveFeedback(f.id)}
                    className="ml-auto rounded-lg border border-line px-2.5 py-1 text-[11px] text-heading hover:border-heading"
                  >
                    标记已处理
                  </button>
                ) : (
                  <span className="ml-auto text-[11px] text-emerald-600">✓ 已处理</span>
                )}
              </div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-heading">{f.message}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  if (queue.length === 0) {
    return (
      <div>
        <p className="rounded-xl border border-line bg-white/60 px-4 py-8 text-center text-sm text-muted">
          审核队列是空的 🎉 AI 分类置信度在 0.3~0.6 之间的建议会出现在这里。
        </p>
        {feedbackBlock}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        共 {queue.length} 条待审核（AI 置信度 30%~60%）。「通过」立即生效并计入热度；「移除」表示该代币不属于此叙事。
      </p>
      {queue.map((row) => {
        const key = `${row.token_id}:${row.narrative_id}`;
        const busy = busyKey === key;
        return (
          <div key={key} className="rounded-xl border border-line bg-white/60 p-4">
            <div className="flex flex-wrap items-center gap-3">
              {row.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={row.image_url} alt={`${row.symbol} 图标`} className="h-8 w-8 rounded-full" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-xs text-muted">
                  {row.symbol.slice(0, 1)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-heading">
                  {row.token_name} <span className="font-mono text-xs text-muted">${row.symbol}</span>
                </p>
                <p className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted">
                  <span>{row.chain}</span>
                  <span className="break-all">{row.address}</span>
                  <CopyCaButton address={row.address} />
                  <a
                    href={`https://dexscreener.com/${row.chain}/${row.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent-deep hover:underline"
                  >
                    K线 ↗
                  </a>
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-heading">
                  → <span className="font-bold">{row.narrative_name}</span>
                </p>
                <p className="text-[11px] text-muted">置信度 {Math.round(row.relevance * 100)}%</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => act(row, "approve")}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                通过
              </button>
              <select
                value={reassignTo[key] ?? ""}
                onChange={(e) => setReassignTo((p) => ({ ...p, [key]: Number(e.target.value) }))}
                className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-heading"
                aria-label="改判到叙事"
              >
                <option value="">改判到…</option>
                {narratives
                  .filter((n) => n.id !== row.narrative_id)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name_zh}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={busy || !reassignTo[key]}
                onClick={() => act(row, "reassign")}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-heading transition-colors hover:border-heading disabled:opacity-50"
              >
                改判
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act(row, "remove")}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                移除
              </button>
            </div>
          </div>
        );
      })}
      {feedbackBlock}
    </div>
  );
}
