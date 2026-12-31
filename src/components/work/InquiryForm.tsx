"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { ServiceDefinition } from "@/lib/services";

export default function InquiryForm({ locale, services }: { locale: Locale; services: ServiceDefinition[] }) {
  const [service, setService] = useState(services[0]?.id ?? "operations");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [acceptedId, setAcceptedId] = useState("");

  useEffect(() => {
    setRequestId(crypto.randomUUID());
    setStartedAt(Date.now());
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setAcceptedId("");
    const form = event.currentTarget;
    const website = (form.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
    try {
      const response = await fetch("/api/market?type=inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, service, name, contact, message, locale, consent, startedAt, website }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message ?? (locale === "zh" ? "提交失败，请稍后重试" : "Submission failed. Please try again."));
      setAcceptedId(data.id);
      setName("");
      setContact("");
      setMessage("");
      setConsent(false);
      setRequestId(crypto.randomUUID());
      setStartedAt(Date.now());
    } catch (error) {
      setError(error instanceof Error ? error.message : locale === "zh" ? "提交失败，请稍后重试" : "Submission failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="ed-inquiry-form">
      <div className="ed-form-grid">
        <label>
          <span>{locale === "zh" ? "合作方向" : "Service"}</span>
          <select value={service} onChange={(event) => setService(event.target.value as ServiceDefinition["id"])} required>
            {services.map((item) => <option key={item.id} value={item.id}>{locale === "zh" ? item.title : item.titleEn}</option>)}
          </select>
        </label>
        <label>
          <span>{locale === "zh" ? "称呼（可选）" : "Name (optional)"}</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="name" />
        </label>
        <label>
          <span>{locale === "zh" ? "联系方式" : "Contact"}</span>
          <input value={contact} onChange={(event) => setContact(event.target.value)} maxLength={160} required autoComplete="email" placeholder={locale === "zh" ? "邮箱 / Telegram / 其他联系方式" : "Email / Telegram / other"} />
        </label>
        <label className="ed-form-full">
          <span>{locale === "zh" ? "项目与需求" : "Project and requirements"}</span>
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} minLength={10} maxLength={2000} required rows={6} placeholder={locale === "zh" ? "请介绍项目阶段、想解决的问题和期望合作方式。" : "Tell me about your project stage, the problem and the collaboration you have in mind."} />
        </label>
        <label className="ed-form-full ed-consent">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required />
          <span>{locale === "zh"
            ? "我同意将以上信息发送给 CryptoZen 与 PEEK GEO LAB，仅用于本次商务咨询与后续联系。信息不会用于投资营销或公开研究。"
            : "I agree to share this information with CryptoZen and PEEK GEO LAB only for this business inquiry and follow-up. It will not be used for investment marketing or public research."}</span>
        </label>
        <label className="ed-honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button className="ed-submit" type="submit" disabled={busy || !consent}>{busy ? (locale === "zh" ? "提交中…" : "Sending…") : (locale === "zh" ? "发送合作咨询 →" : "Send inquiry →")}</button>
      {error && <p className="ed-form-error" role="alert">{error}</p>}
      {acceptedId && <p className="ed-form-success" role="status">{locale === "zh" ? `已收到咨询，编号 ${acceptedId}。我会通过你留下的联系方式回复。` : `Inquiry received (${acceptedId}). I’ll reply using your contact details.`}</p>}
      <p className="ed-form-note">{locale === "zh" ? "仅提交本次沟通所需的信息。不共享登录 Cookie，不读取其他网站用户数据。" : "Only information needed for this conversation is sent. No login cookies or user data from other sites are shared."}</p>
    </form>
  );
}
