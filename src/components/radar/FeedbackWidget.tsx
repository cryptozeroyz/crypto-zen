"use client";

/**
 * FeedbackWidget.tsx —— 叙事页纠错/反馈入口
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
      <button type="button" className="rd-feedback-entry" onClick={() => setOpen(true)}>
        {labels.entry}
      </button>
    );
  }

  return (
    <div className="rd-feedback">
      {state === "done" ? (
        <p className="rd-feedback__done">✓ {labels.thanks}</p>
      ) : (
        <>
          <div className="rd-feedback__kinds">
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
                className="rd-chip"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            className="rd-textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={labels.messagePh}
            maxLength={1000}
            rows={3}
          />
          <div className="rd-feedback__row">
            <input
              className="rd-input"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={labels.contactPh}
              maxLength={100}
            />
            <button
              type="button"
              className="ui-btn ui-btn--primary ui-btn--sm"
              disabled={state === "sending" || message.trim().length < 5}
              onClick={submit}
            >
              {state === "sending" ? labels.sending : labels.submit}
            </button>
          </div>
          {state === "error" && <p className="rd-feedback__error">{labels.error}</p>}
        </>
      )}
    </div>
  );
}
