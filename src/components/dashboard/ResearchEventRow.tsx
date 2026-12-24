"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CoinAvatar from "@/components/CoinAvatar";
import DisclosureBadges from "@/components/dashboard/DisclosureBadges";
import ShareCallButton from "@/components/dashboard/ShareCallButton";
import {
  disclosureLabelsOf,
  fmtCalledAt,
  getTr,
  stanceLabel,
  verdictLabel,
} from "@/components/dashboard/tr";
import { avatarHue, formatPrice, safeTokenSlug } from "@/lib/coin-format";
import { statusOf } from "@/lib/calls-stats";
import { callInvalidation, callThesis, updateContent } from "@/lib/calls-text";
import {
  latestResearchEvent,
  researchEventDisplayText,
  researchEditorNote,
  researchEventText,
  type ResearchEvent,
} from "@/lib/research-events";
import type { CallRecord } from "@/lib/calls";
import type { Locale } from "@/lib/i18n";

export interface ResearchPrice {
  priceUsd?: number;
  mcap?: number;
  imageUrl?: string;
}

export default function ResearchEventRow({
  record,
  locale,
  event = latestResearchEvent(record),
  price,
  defaultExpanded = false,
  onNavigate,
}: {
  record: CallRecord;
  locale: Locale;
  event?: ResearchEvent;
  price?: ResearchPrice;
  defaultExpanded?: boolean;
  onNavigate?: (callId: string) => void;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const addressRef = useRef<HTMLElement>(null);
  const tr = getTr(locale);
  const { call } = record;

  useEffect(() => {
    const expandTarget = () => {
      if (window.location.hash === `#call-${call.id}`) setExpanded(true);
    };
    expandTarget();
    window.addEventListener("hashchange", expandTarget);
    return () => window.removeEventListener("hashchange", expandTarget);
  }, [call.id]);
  const detailHref = `/${locale}/token/${safeTokenSlug(call.symbol)}#call-${call.id}`;
  const evidenceId = `evidence-${call.id}`;
  const summary = researchEventDisplayText(record, event, locale);
  const editorNote = researchEditorNote(record, locale);
  const currentPrice = record.outcome ? record.outcome.priceAtClose : price?.priceUsd;
  const performance = currentPrice === undefined ? null : (currentPrice / call.priceAtCall - 1) * 100;

  const eventLabel = (() => {
    if (event.kind === "outcome" && record.outcome) return verdictLabel(record.outcome.verdict, tr);
    if (event.fromStance && event.toStance) return `${stanceLabel(event.fromStance, tr)} → ${stanceLabel(event.toStance, tr)}`;
    if (event.kind === "update") {
      return event.update?.type === "position-change"
        ? locale === "zh" ? "持仓更新" : "Position update"
        : locale === "zh" ? "跟踪更新" : "Research update";
    }
    return `${locale === "zh" ? "首次判断" : "Initial view"} · ${stanceLabel(call.stance, tr)}`;
  })();
  const eventTone = record.outcome?.verdict === "wrong" && event.kind === "outcome"
    ? " wrong"
    : event.toStance === "bullish" ? " up" : "";
  const shortTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(event.at)
    ? `${event.at.slice(5, 10).replace("-", "/")} ${event.at.slice(11, 16)}`
    : fmtCalledAt(event.at);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(call.contractAddress);
      setCopyState("copied");
    } catch {
      if (addressRef.current) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(addressRef.current);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyState("manual");
    }
    window.setTimeout(() => setCopyState("idle"), 3000);
  };

  return (
    <article id={`call-${call.id}`} className={`cz-event${expanded ? " expanded" : ""}`} data-call-id={call.id}>
      <div className="cz-event-main">
        <CoinAvatar imageUrl={price?.imageUrl} symbol={call.symbol} hue={avatarHue(call.contractAddress)} size={48} />
        <div className="cz-event-content">
          <div className="cz-event-heading">
            <div className="cz-event-title-wrap">
              <Link href={detailHref} className="cz-event-title" onClick={() => onNavigate?.(call.id)}>
                <strong className="cz-event-symbol">{call.symbol}</strong>
                <span className={`cz-event-label${eventTone}`}>{eventLabel}</span>
              </Link>
            </div>
            <time className="cz-event-time cz-mono" dateTime={event.at} title={fmtCalledAt(event.at)}>{shortTime}</time>
          </div>

          <p className={`cz-event-summary${summary ? "" : " missing"}`}>
            {summary || (locale === "zh" ? "本次调整未附说明；展开「查看依据」可读到最初的判断。" : "No reason was given for this change. Open “View evidence” to read the original thesis.")}
          </p>

          <div className="cz-event-meta">
            <span className="cz-event-chain cz-mono">{call.chain}</span>
            <span className="cz-event-meta-dot" aria-hidden="true">·</span>
            <DisclosureBadges record={record} labels={disclosureLabelsOf(tr)} historicalLabel={tr.historical} />
            {statusOf(record) === "expired" && (
              <span className="cz-badge">{tr["status.expired"]}</span>
            )}
            {performance !== null && (
              <span className={`cz-event-performance cz-mono${performance >= 0 ? " positive" : " negative"}`}>
                {tr.performance} {performance >= 0 ? "+" : ""}{performance.toFixed(1)}%
              </span>
            )}
          </div>

          <div className="cz-event-actions">
            <button type="button" className="cz-evidence-toggle" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-controls={evidenceId}>
              {expanded ? (locale === "zh" ? "收起依据" : "Hide evidence") : (locale === "zh" ? "查看依据" : "View evidence")}
              <span aria-hidden="true">{expanded ? " −" : " +"}</span>
            </button>
            <Link href={detailHref} className="cz-full-record" onClick={() => onNavigate?.(call.id)}>
              {locale === "zh" ? "查看完整记录" : "View full record"} →
            </Link>
          </div>
        </div>
      </div>

      <div id={evidenceId} className="cz-event-evidence" hidden={!expanded}>
        <div className="cz-evidence-grid">
          <section>
            <h3>{locale === "zh" ? "原始依据" : "Original thesis"}</h3>
            <p>{callThesis(call, locale)}</p>
          </section>
          <section>
            <h3>{tr.invalidation}</h3>
            <p>{callInvalidation(call, locale)}</p>
            {editorNote && <p className="ed-editor-note">{editorNote}</p>}
          </section>
        </div>

        {record.updates.length > 0 && (
          <section className="cz-evidence-updates">
            <h3>{locale === "zh" ? "后续记录" : "Later updates"}</h3>
            <ol>
              {[...record.updates].sort((a, b) => b.at.localeCompare(a.at)).map((update, index) => (
                <li key={`${update.at}-${index}`}>
                  <time className="cz-mono" dateTime={update.at}>{fmtCalledAt(update.at)}</time>
                  <p>{updateContent(update, locale)}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {record.outcome && (
          <section className="cz-evidence-outcome">
            <h3>{locale === "zh" ? "结果与教训" : "Outcome and lesson"}</h3>
            <p>{researchEventText(record, { ...event, kind: "outcome" }, locale)}</p>
            <span className="cz-mono">{fmtCalledAt(record.outcome.closedAt)} · {record.outcome.returnAtClose >= 0 ? "+" : ""}{record.outcome.returnAtClose}%</span>
          </section>
        )}

        <div className="cz-contract-block">
          <div>
            <span>{locale === "zh" ? "合约地址" : "Contract address"}</span>
            <code ref={addressRef}>{call.contractAddress}</code>
          </div>
          <div className="cz-contract-actions">
            <button type="button" onClick={() => void copyAddress()}>{locale === "zh" ? "复制合约地址" : "Copy contract"}</button>
            <ShareCallButton id={call.id} symbol={call.symbol} locale={locale} labels={tr.share} compact />
            {call.proofUrl && <a href={call.proofUrl} target="_blank" rel="noopener noreferrer">{locale === "zh" ? "原始来源" : "Original source"} ↗</a>}
          </div>
        </div>
        <p className="cz-copy-status" aria-live="polite">
          {copyState === "copied"
            ? locale === "zh" ? `已复制 ${call.chain} 地址 · …${call.contractAddress.slice(-4)}` : `Copied ${call.chain} address · …${call.contractAddress.slice(-4)}`
            : copyState === "manual"
              ? locale === "zh" ? "地址已选中，请手动复制。" : "Address selected. Copy it manually."
              : ""}
        </p>
        {currentPrice !== undefined && <span className="sr-only">{formatPrice(currentPrice)}</span>}
      </div>
    </article>
  );
}
