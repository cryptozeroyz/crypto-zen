"use client";

/**
 * RadarTokens.tsx —— 代币归属管理 + 手动添加代币
 * 上：搜索任意代币 → 查看/追加/移除它的叙事归属（修复「归类错了没法改」）
 * 下：按 CA 手动添加代币（先 lookup 查重：已存在则提示并列出当前归属）
 */

import { useCallback, useEffect, useState } from "react";

interface Mapping {
  narrative_id: number;
  reviewed: number;
  source: string;
  name_zh: string;
  slug: string;
}
interface TokenRow {
  id: number;
  chain: string;
  address: string;
  symbol: string;
  name: string;
  image_url: string | null;
  banned: number;
  mappings: Mapping[];
}
interface NarrativeOpt {
  id: number;
  slug: string;
  name_zh: string;
}
interface Preview {
  chain: string;
  address: string;
  symbol: string;
  name: string;
  image_url: string | null;
  price: number;
  mcap: number | null;
}

export default function RadarTokens() {
  const [q, setQ] = useState("");
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [narratives, setNarratives] = useState<NarrativeOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [assignTo, setAssignTo] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState("");

  /* 手动添加 */
  const [ca, setCa] = useState("");
  const [lookupMsg, setLookupMsg] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async (query: string, unassigned = false) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/radar/tokens?q=${encodeURIComponent(query)}${unassigned ? "&filter=unassigned" : ""}`,
        { cache: "no-store" }
      );
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "加载失败");
      setTokens(j.tokens);
      setNarratives(j.narratives);
      setUnassignedCount(j.unassignedCount ?? 0);
    } catch (e) {
      alert(String(e instanceof Error ? e.message : e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("", unassignedOnly);
  }, [load, unassignedOnly]);

  const post = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/admin/radar/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  const assign = async (t: TokenRow) => {
    const nid = assignTo[t.id];
    if (!nid) return;
    setBusy(`a${t.id}`);
    const j = await post({ action: "assign", tokenId: t.id, narrativeId: nid });
    if (!j.ok) alert(j.message || "操作失败");
    setBusy("");
    await load(q, unassignedOnly);
  };

  const toggleBan = async (t: TokenRow) => {
    const ban = !t.banned;
    if (
      ban &&
      !window.confirm(
        `确定删除 ${t.symbol}（${t.chain}）？

将同时：从全部叙事除名（留痕可恢复）、停止采集行情、立即从热度分中剔除。`
      )
    )
      return;
    setBusy(`b${t.id}`);
    const j = await post({ action: ban ? "ban" : "unban", tokenId: t.id });
    if (!j.ok) alert(j.message || "操作失败");
    setBusy("");
    await load(q, unassignedOnly);
  };

  const removeMapping = async (t: TokenRow, m: Mapping) => {
    setBusy(`r${t.id}${m.narrative_id}`);
    const res = await fetch("/api/admin/radar/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove", tokenId: t.id, narrativeId: m.narrative_id }),
    });
    const j = await res.json();
    if (!j.ok) alert(j.message || "操作失败");
    setBusy("");
    await load(q, unassignedOnly);
  };

  const lookup = async () => {
    setAdding(true);
    setLookupMsg("");
    setPreview(null);
    setPicked([]);
    try {
      const j = await post({ action: "lookup", ca: ca.trim() });
      if (!j.ok) throw new Error(j.message || "查询失败");
      if (j.exists) {
        const names = (j.tokens as Array<{ symbol: string; chain: string; narratives: Array<{ name_zh: string }> }>)
          .map((t) => `${t.symbol}（${t.chain}）→ ${t.narratives.map((n) => n.name_zh).join("、") || "暂无叙事"}`)
          .join("；");
        setLookupMsg(`⚠️ 该合约已存在：${names}。可在上方搜索结果中直接调整归属。`);
        await load(ca.trim());
      } else {
        setPreview(j.preview);
      }
    } catch (e) {
      setLookupMsg(String(e instanceof Error ? e.message : e));
    } finally {
      setAdding(false);
    }
  };

  const add = async () => {
    if (!preview || picked.length === 0) return;
    setAdding(true);
    try {
      const j = await post({ action: "add", ca: preview.address, narrativeIds: picked });
      if (!j.ok) throw new Error(j.message || "添加失败");
      setLookupMsg(`✅ ${preview.symbol} 已加入 ${picked.length} 个叙事，前台即刻可见。`);
      setPreview(null);
      setCa("");
      setPicked([]);
      await load("", unassignedOnly);
    } catch (e) {
      setLookupMsg(String(e instanceof Error ? e.message : e));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* 手动添加 */}
      <section className="rounded-xl border border-line bg-white/60 p-4">
        <h2 className="text-sm font-bold text-heading">手动添加代币</h2>
        <div className="mt-3 flex gap-2">
          <input
            value={ca}
            onChange={(e) => setCa(e.target.value)}
            placeholder="粘贴合约地址（CA），支持 solana / robinhood / bsc / base"
            className="flex-1 rounded-lg border border-line bg-white px-3 py-2 font-mono text-xs"
          />
          <button
            type="button"
            disabled={adding || ca.trim().length < 20}
            onClick={lookup}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-deep disabled:opacity-50"
          >
            {adding ? "查询中…" : "查询"}
          </button>
        </div>
        {lookupMsg && <p className="mt-2 text-xs text-muted">{lookupMsg}</p>}
        {preview && (
          <div className="mt-3 rounded-lg border border-line bg-white p-3">
            <p className="text-sm font-bold text-heading">
              {preview.name} <span className="font-mono text-xs text-muted">${preview.symbol} · {preview.chain}</span>
            </p>
            <p className="mt-1 text-[11px] text-muted">
              价格 ${preview.price} {preview.mcap ? `· 市值 $${Math.round(preview.mcap).toLocaleString()}` : ""}
            </p>
            <p className="mt-2 text-xs text-heading">选择归属叙事（可多选）：</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {narratives.map((n) => (
                <label
                  key={n.id}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors ${
                    picked.includes(n.id) ? "border-accent bg-accent/10 font-bold text-accent-deep" : "border-line text-muted hover:text-heading"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={picked.includes(n.id)}
                    onChange={(e) =>
                      setPicked((p) => (e.target.checked ? [...p, n.id] : p.filter((x) => x !== n.id)))
                    }
                  />
                  {n.name_zh}
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={adding || picked.length === 0}
              onClick={add}
              className="mt-3 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-deep disabled:opacity-50"
            >
              添加到 {picked.length} 个叙事
            </button>
          </div>
        )}
      </section>

      {/* 搜索与归属管理 */}
      <section>
        <h2 className="text-sm font-bold text-heading">代币归属管理</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load(q, unassignedOnly)}
            placeholder="搜索 symbol / 名称 / 合约地址"
            className="min-w-[220px] flex-1 rounded-lg border border-line bg-white px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => load(q, unassignedOnly)}
            className="rounded-lg border border-line px-4 py-2 text-xs text-heading hover:border-heading"
          >
            搜索
          </button>
          <button
            type="button"
            onClick={() => setUnassignedOnly((v) => !v)}
            className={`rounded-lg border px-4 py-2 text-xs transition-colors ${
              unassignedOnly
                ? "border-accent bg-accent/10 font-bold text-accent-deep"
                : "border-line text-muted hover:text-heading"
            }`}
          >
            只看无叙事归属（{unassignedCount}）
          </button>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-muted">加载中…</p>
        ) : (
          <div className="mt-4 space-y-3">
            {tokens.map((t) => (
              <div key={t.id} className={`rounded-xl border p-4 ${t.banned ? "border-red-200 bg-red-50/40 opacity-75" : "border-line bg-white/60"}`}>
                <div className="flex flex-wrap items-center gap-3">
                  {t.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.image_url} alt={`${t.symbol} 图标`} className="h-8 w-8 rounded-full" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-xs text-muted">
                      {t.symbol.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-heading">
                      {t.name} <span className="font-mono text-xs text-muted">${t.symbol}</span>
                      {t.banned ? (
                        <span className="ml-2 rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[11px] text-red-600">已删除</span>
                      ) : null}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted">{t.chain} · {t.address}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy === `b${t.id}`}
                    onClick={() => toggleBan(t)}
                    className={`rounded-lg border px-3 py-1 text-xs transition-colors disabled:opacity-50 ${
                      t.banned
                        ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        : "border-red-200 text-red-600 hover:bg-red-50"
                    }`}
                  >
                    {t.banned ? "恢复代币" : "🚫 删除（垃圾/貔貅）"}
                  </button>
                  {t.banned ? null : t.mappings.length === 0 ? <span className="text-xs text-muted">暂无叙事归属</span> : null}
                  {t.mappings.map((m) => (
                    <span
                      key={m.narrative_id}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                        m.reviewed ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-amber-300 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {m.name_zh}
                      {!m.reviewed && <span className="text-[9px]">待审</span>}
                      <button
                        type="button"
                        aria-label={`移除 ${m.name_zh}`}
                        disabled={busy === `r${t.id}${m.narrative_id}`}
                        onClick={() => removeMapping(t, m)}
                        className="ml-0.5 text-red-500 hover:text-red-700 disabled:opacity-50"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <select
                    value={assignTo[t.id] ?? ""}
                    onChange={(e) => setAssignTo((p) => ({ ...p, [t.id]: Number(e.target.value) }))}
                    className="rounded-lg border border-line bg-white px-2 py-1 text-xs"
                    aria-label="追加叙事"
                  >
                    <option value="">+ 追加叙事…</option>
                    {narratives
                      .filter((n) => !t.mappings.some((m) => m.narrative_id === n.id))
                      .map((n) => (
                        <option key={n.id} value={n.id}>{n.name_zh}</option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!assignTo[t.id] || busy === `a${t.id}`}
                    onClick={() => assign(t)}
                    className="rounded-lg border border-line px-3 py-1 text-xs text-heading hover:border-heading disabled:opacity-50"
                  >
                    添加
                  </button>
                </div>
              </div>
            ))}
            {tokens.length === 0 && <p className="text-sm text-muted">没有匹配的代币</p>}
          </div>
        )}
      </section>
    </div>
  );
}
