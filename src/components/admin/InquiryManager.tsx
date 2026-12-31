"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Inquiry } from "@/lib/inquiry-store";

export default function InquiryManager({ initialInquiries, crmConfigured }: { initialInquiries: Inquiry[]; crmConfigured: boolean }) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState("");

  const sync = async () => {
    setSyncing(true);
    setResult("");
    try {
      const response = await fetch("/api/admin/inquiries/sync", { method: "POST" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message ?? "同步失败");
      setResult(`本次同步 ${data.synced} 条，剩余待同步 ${data.pending} 条`);
      router.refresh();
    } catch (error) {
      setResult(error instanceof Error ? error.message : "同步失败");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-3 text-sm text-muted">
        <span>{crmConfigured ? "PEEK CRM 已配置，失败记录可按退避时间重试。" : "当前仅保存到本地私有线索表，配置 PEEK CRM 后可同步。"}</span>
        {crmConfigured && <button type="button" disabled={syncing} onClick={() => void sync()} className="rounded-lg border border-line px-3 py-1.5 text-xs text-heading">{syncing ? "同步中…" : "重试待同步线索"}</button>}
        {result && <span>{result}</span>}
      </div>
      {initialInquiries.length === 0 && <p className="text-sm text-muted">暂无合作线索。</p>}
      {initialInquiries.map((inquiry) => (
        <article key={inquiry.id} className="grid gap-2 border-b border-line py-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <strong className="text-heading">{inquiry.name || "未留称呼"}</strong>
            <span className="text-xs text-muted">{inquiry.service}</span>
            <span className="text-xs text-muted">{inquiry.syncStatus} · 尝试 {inquiry.syncAttempts} 次</span>
            <time className="ml-auto font-mono text-xs text-muted">{inquiry.receivedAt.replace("T", " ").slice(0, 16)}</time>
          </div>
          <p className="text-xs text-muted">联系方式：{inquiry.contact}</p>
          <p className="whitespace-pre-wrap text-heading">{inquiry.message}</p>
          <p className="font-mono text-[11px] text-muted">{inquiry.id} · {inquiry.source} · {inquiry.locale}</p>
          {inquiry.lastError && <p className="text-xs text-red-600">最近错误：{inquiry.lastError}</p>}
        </article>
      ))}
    </div>
  );
}
