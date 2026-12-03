"use client";

/**
 * RadarCompliance.tsx —— 社交合规面板（V0.3 S4 · SOCIAL_COMPLIANCE.md 的可视化）
 * 源开关（紧急停用）/ 白名单社区管理（添加/停用/清除数据）/ 采集与删除日志。
 */

import { useCallback, useEffect, useState } from "react";

interface SourceRow {
  platform: string;
  enabled: boolean;
  registered: boolean;
  lastRun: { ok: number; items: number; ran_at: string } | null;
  mentions: number;
}
interface CommunityRow {
  id: number;
  platform: string;
  external_id: string;
  display_name: string;
  enabled: number;
  authorized_by: string | null;
}
interface PurgeRow {
  scope: string;
  deleted: number;
  ran_at: string;
}

const PLATFORM_ZH: Record<string, string> = {
  hackernews: "Hacker News", bluesky: "Bluesky", github: "GitHub",
  rss: "RSS", telegram: "Telegram", reddit: "Reddit（未授权，禁用）",
};

export default function RadarCompliance() {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [communities, setCommunities] = useState<CommunityRow[]>([]);
  const [purges, setPurges] = useState<PurgeRow[]>([]);
  const [totals, setTotals] = useState({ mentions: 0, candidates: 0 });
  const [loading, setLoading] = useState(true);
  const [feedUrl, setFeedUrl] = useState("");
  const [feedName, setFeedName] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/radar/social", { cache: "no-store" });
      const j = await res.json();
      if (j.ok) {
        setSources(j.sources);
        setCommunities(j.communities);
        setPurges(j.purges);
        setTotals(j.totals);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const post = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/admin/radar/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!j.ok) alert(j.message || "操作失败");
    await load();
    return j;
  };

  if (loading) return <p className="text-sm text-muted">加载中…</p>;

  return (
    <div className="space-y-8">
      {/* 源开关 */}
      <section>
        <h2 className="text-sm font-bold text-heading">数据源开关（紧急停用点这里）</h2>
        <p className="mt-1 text-[11px] text-muted">
          累计提及 {totals.mentions} 条 · 观察中候选 {totals.candidates} 个 · 全局停用还可设环境变量 SOCIAL_ENGINE_ENABLED=false
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sources.map((s) => (
            <div key={s.platform} className={`rounded-xl border p-3.5 ${s.enabled ? "border-line bg-white/60" : "border-line/50 bg-black/[0.02] opacity-70"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-heading">{PLATFORM_ZH[s.platform] ?? s.platform}</span>
                <button
                  type="button"
                  disabled={s.platform === "reddit"}
                  onClick={() => post({ action: "toggle-source", platform: s.platform, enabled: !s.enabled })}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors disabled:cursor-not-allowed ${
                    s.enabled ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : "bg-black/10 text-muted hover:bg-black/20"
                  }`}
                >
                  {s.enabled ? "运行中" : "已停用"}
                </button>
              </div>
              <p className="mt-1.5 text-[10.5px] text-muted">
                提及 {s.mentions}
                {s.lastRun
                  ? ` · 最近一轮 ${s.lastRun.ok ? "✓" : "✗"} ${s.lastRun.items} 条（${new Date(s.lastRun.ran_at + "Z").toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })}）`
                  : " · 尚未运行"}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 白名单 */}
      <section>
        <h2 className="text-sm font-bold text-heading">白名单社区（{communities.length}）</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            placeholder="RSS Feed URL（https://…）"
            className="min-w-[260px] flex-1 rounded-lg border border-line bg-white px-3 py-2 font-mono text-xs"
          />
          <input
            value={feedName}
            onChange={(e) => setFeedName(e.target.value)}
            placeholder="显示名（可选）"
            className="w-40 rounded-lg border border-line bg-white px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={feedUrl.trim().length < 10}
            onClick={async () => {
              await post({ action: "add-community", platform: "rss", externalId: feedUrl.trim(), displayName: feedName.trim() || feedUrl.trim() });
              setFeedUrl("");
              setFeedName("");
            }}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-deep disabled:opacity-50"
          >
            + 添加 RSS 源
          </button>
        </div>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-black/[0.03] text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">平台</th>
                <th className="px-3 py-2 font-medium">社区</th>
                <th className="px-3 py-2 font-medium">授权记录</th>
                <th className="px-3 py-2 font-medium">状态</th>
                <th className="px-3 py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {communities.map((c) => (
                <tr key={c.id} className="border-t border-line/60">
                  <td className="px-3 py-2 text-muted">{c.platform}</td>
                  <td className="max-w-[260px] truncate px-3 py-2 font-mono text-[11px] text-heading" title={c.external_id}>
                    {c.display_name}
                  </td>
                  <td className="px-3 py-2 text-[10.5px] text-muted">{c.authorized_by ?? "—"}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => post({ action: "toggle-community", id: c.id, enabled: !c.enabled })}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.enabled ? "bg-emerald-100 text-emerald-700" : "bg-black/10 text-muted"}`}
                    >
                      {c.enabled ? "启用" : "停用"}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`清除「${c.display_name}」的全部已存数据并停用？（合规删除，不可撤销）`)) {
                          void post({ action: "purge-community", id: c.id });
                        }
                      }}
                      className="text-[11px] text-red-600 hover:underline"
                    >
                      清除数据
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 删除日志 */}
      <section>
        <h2 className="text-sm font-bold text-heading">保留期与删除日志</h2>
        {purges.length === 0 ? (
          <p className="mt-2 text-xs text-muted">还没有删除记录（片段保留 14 天、小时聚合 90 天，到期自动清理并记录在此）。</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-xs">
            {purges.map((p, i) => (
              <li key={i} className="rounded-lg border border-line/60 px-3 py-2 text-muted">
                <span className="font-mono">{p.scope}</span> · 删除 {p.deleted} 条 ·{" "}
                {new Date(p.ran_at + "Z").toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
