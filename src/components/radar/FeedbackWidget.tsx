"use client";

/**
 * FeedbackWidget.tsx —— 叙事页纠错/反馈入口（批次 C）
 * 折叠式小表单：类型 + 描述 + 可选联系方式；附带当前叙事 slug。
 * 提交到 /api/radar/feedback（服务端限流 + 清洗），进后台审核队列页的处理列表。
 */

import { useState } from "react";

export interface FeedbackLabels {
  entry: string;
  typeClassification: string;
  typeData: string;
  typeOther: string;
  messagePh: string;
  contactPh: string;
  submit: string;
  sending: string;
  thanks: string;
  error: string;
}

export default function FeedbackWidget({
  slug,
  labels,
}: {
  slug: string;
  labels: FeedbackLabels;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"classification" | "data" | "other">("classification");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  const submit = async () => {
    if (message.trim().length < 5) return;
    setState("sending");
    try {
      const res = await fetch("/api/radar/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, kind, message: message.trim(), contact: contact.trim() || undefined }),
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.message || "failed");
      setState("done");
      setMessage("");
    } catch {
      setState("error");
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 text-[11px] text-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-accent-deep"
      >
        {labels.entry}
      </button>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-white/60 p-4 dark:bg-white/[0.03]">
      {state === "done" ? (
        <p className="text-sm text-emerald-600">✓ {labels.thanks}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["classification", labels.typeClassification],
                ["data", labels.typeData],
                ["other", labels.typeOther],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  kind === k ? "border-accent font-bold text-accent-deep" : "border-line text-muted hover:text-heading"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={labels.messagePh}
            maxLength={1000}
            rows={3}
            className="mt-2.5 w-full rounded-lg border border-line bg-white px-3 py-2 text-xs leading-relaxed dark:bg-black/20"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={labels.contactPh}
              maxLength={100}
              className="min-w-[180px] flex-1 rounded-lg border border-line bg-white px-3 py-1.5 text-xs dark:bg-black/20"
            />
            <button
              type="button"
              disabled={state === "sending" || message.trim().length < 5}
              onClick={submit}
              className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-deep disabled:opacity-50"
            >
              {state === "sending" ? labels.sending : labels.submit}
            </button>
          </div>
          {state === "error" && <p className="mt-2 text-[11px] text-red-500">{labels.error}</p>}
        </>
      )}
    </div>
  );
}
