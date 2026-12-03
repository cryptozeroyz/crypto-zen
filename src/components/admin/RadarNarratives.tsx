"use client";

/**
 * RadarNarratives.tsx —— 叙事管理
 * 列表（热度/生命周期/代币数/待审数）+ 新建 + 行内编辑（名称/分类/关键词/状态）。
 * 种子叙事由首次采集自动导入，这里可以做后续全部调整。
 */

import { useCallback, useEffect, useState } from "react";

interface NarrativeRow {
  id: number;
  slug: string;
  name_en: string;
  name_zh: string;
  category: string;
  keywords: string;
  status: string;
  token_count: number;
  pending_count: number;
  heat: number | null;
  lifecycle: string | null;
}

const CATEGORIES = ["ai", "animal", "culture", "people", "infra", "defi", "gaming", "other"];
const LIFECYCLE_ZH: Record<string, string> = {
  collecting: "采集中", emerging: "萌芽", heating: "升温", peaking: "爆发", cooling: "退潮", dormant: "沉寂",
};

const EMPTY_FORM = { slug: "", name_en: "", name_zh: "", category: "other", keywords: "" };

export default function RadarNarratives() {
  const [list, setList] = useState<NarrativeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, status: "active" });
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState<number | null>(null);

  const genSummary = async (n: NarrativeRow) => {
    setSummaryBusy(n.id);
    try {
      const res = await fetch("/api/admin/radar/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate-summary", slug: n.slug }),
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "生成失败");
      alert(`「${n.name_zh}」中英摘要已生成（${j.tokens} tokens），前台详情页立即可见。`);
    } catch (e) {
      alert(String(e instanceof Error ? e.message : e));
    } finally {
      setSummaryBusy(null);
    }
  };

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/radar/narratives", { cache: "no-store" });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "加载失败");
      setList(j.narratives);
      setError("");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (action: "create" | "update", id?: number) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/radar/narratives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id, ...form }),
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "保存失败");
      setEditing(null);
      setCreating(false);
      setForm({ ...EMPTY_FORM, status: "active" });
      await load();
    } catch (e) {
      alert(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-muted">加载中…</p>;
  if (error) return <p className="text-sm text-red-600">加载失败：{error}</p>;

  const formFields = (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={form.name_zh}
          onChange={(e) => setForm((p) => ({ ...p, name_zh: e.target.value }))}
          placeholder="中文名（如：AI 代理）"
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm"
        />
        <input
          value={form.name_en}
          onChange={(e) => setForm((p) => ({ ...p, name_en: e.target.value }))}
          placeholder="英文名（如：AI Agents）"
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm"
        />
        <select
          value={form.category}
          onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm"
          aria-label="分类"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {editing !== null ? (
          <select
            value={form.status}
            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm"
            aria-label="状态"
          >
            <option value="active">active（参与热度计算）</option>
            <option value="dormant">dormant（暂停）</option>
            <option value="archived">archived（归档）</option>
          </select>
        ) : (
          <input
            value={form.slug}
            onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
            placeholder="slug（如：ai-agents，建后不可改）"
            className="rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm"
          />
        )}
      </div>
      <input
        value={form.keywords}
        onChange={(e) => setForm((p) => ({ ...p, keywords: e.target.value }))}
        placeholder="关键词（逗号分隔，AI 分类用，如：AI agent, agentic, eliza）"
        className="mt-2 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
      />
    </>
  );

  return (
    <div className="space-y-4">
      {/* 新建 */}
      <div className="rounded-xl border border-line bg-white/60 p-4">
        {creating ? (
          <div>
            {formFields}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => submit("create")}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-deep disabled:opacity-50"
              >
                创建叙事
              </button>
              <button
                type="button"
                onClick={() => { setCreating(false); setForm({ ...EMPTY_FORM, status: "active" }); }}
                className="rounded-lg border border-line px-4 py-2 text-xs text-muted"
              >
                取消
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { setCreating(true); setEditing(null); setForm({ ...EMPTY_FORM, status: "active" }); }}
            className="text-sm font-medium text-accent hover:underline"
          >
            + 新建叙事
          </button>
        )}
      </div>

      {/* 列表 */}
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-black/[0.03] text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">叙事</th>
              <th className="px-3 py-2 font-medium">分类</th>
              <th className="px-3 py-2 font-medium text-right">热度</th>
              <th className="px-3 py-2 font-medium">阶段</th>
              <th className="px-3 py-2 font-medium text-right">代币</th>
              <th className="px-3 py-2 font-medium text-right">待审</th>
              <th className="px-3 py-2 font-medium">状态</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {list.map((n) => (
              <>
                <tr key={n.id} className="border-t border-line/60">
                  <td className="px-3 py-2">
                    <p className="font-bold text-heading">{n.name_zh}</p>
                    <p className="font-mono text-[10px] text-muted">{n.slug}</p>
                  </td>
                  <td className="px-3 py-2 text-muted">{n.category}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-bold text-heading">
                    {n.heat != null ? n.heat.toFixed(1) : "—"}
                  </td>
                  <td className="px-3 py-2">
                    {n.lifecycle ? (LIFECYCLE_ZH[n.lifecycle] ?? n.lifecycle) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{n.token_count}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {n.pending_count > 0 ? (
                      <span className="font-bold text-amber-600">{n.pending_count}</span>
                    ) : (
                      0
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span className={n.status === "active" ? "text-emerald-600" : "text-muted"}>
                      {n.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      disabled={summaryBusy === n.id}
                      onClick={() => genSummary(n)}
                      title="重新生成该叙事的中英 AI 摘要"
                      className="mr-3 text-accent hover:underline disabled:opacity-50"
                    >
                      {summaryBusy === n.id ? "生成中…" : "生成摘要"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editing === n.id) {
                          setEditing(null);
                        } else {
                          setEditing(n.id);
                          setCreating(false);
                          setForm({
                            slug: n.slug, name_en: n.name_en, name_zh: n.name_zh,
                            category: n.category, keywords: n.keywords, status: n.status,
                          });
                        }
                      }}
                      className="text-accent hover:underline"
                    >
                      {editing === n.id ? "收起" : "编辑"}
                    </button>
                  </td>
                </tr>
                {editing === n.id && (
                  <tr key={`${n.id}-edit`} className="border-t border-line/60 bg-black/[0.02]">
                    <td colSpan={8} className="px-3 py-3">
                      {formFields}
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => submit("update", n.id)}
                          className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-deep disabled:opacity-50"
                        >
                          保存
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="rounded-lg border border-line px-4 py-2 text-xs text-muted"
                        >
                          取消
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
