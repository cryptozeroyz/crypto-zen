"use client";

/**
 * HomeTrackRecord.tsx —— 首页「Track Record」区块（calls 数据源）
 * 一排三张：最近 2 条判断的大卡片 + 「查看完整看板」入口卡。
 * 卡片突出「判断时间 + 判断以来表现」；24H 涨跌幅不再显眼。
 * 点击卡片任意处进入详情页（内部链接/按钮保持原行为）。
 */

import Link from "next/link";
import { useState } from "react";
import CoinAvatar from "@/components/CoinAvatar";
import { DisclosureBadges } from "@/components/dashboard/TrackRecordClient";
import { disclosureLabelsOf } from "@/components/dashboard/tr";
import { getTr, stanceLabel, verdictLabel, fmtCalledAt, STANCE_BADGE, VERDICT_BADGE, type Tr } from "@/components/dashboard/tr";
import ShareCallButton from "@/components/dashboard/ShareCallButton";
import { avatarHue, formatMcap, formatPrice, safeTokenSlug } from "@/lib/coin-format";
import { statusOf } from "@/lib/calls-stats";
import type { CallRecord } from "@/lib/calls";
import type { Locale } from "@/lib/i18n";

export interface CurrentPrice {
  priceUsd?: number;
  mcap?: number;
  change24h?: number;
  imageUrl?: string;
}

/** 日志正文去 Markdown 记号的纯文本摘要 */
function plainSnippet(md: string, max = 72) {
  const text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*`_|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export default function HomeTrackRecord({
  records,
  locale,
  currentMap = {},
  viewAllHref,
  boardTitle,
}: {
  records: CallRecord[];
  locale: Locale;
  /** CA → 现价（服务端预取） */
  currentMap?: Record<string, CurrentPrice>;
  viewAllHref: string;
  boardTitle: string;
}) {
  const tr: Tr = getTr(locale);

  /* 5 币 + 1 看板入口：桌面两排三个（3+3），卡片紧凑 */
  return (
    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
      {records.map(({ call, updates, outcome }) => {
        const cur = currentMap[call.contractAddress];
        const curPrice = outcome ? outcome.priceAtClose : cur?.priceUsd;
        const perf =
          curPrice !== undefined
            ? (curPrice / call.priceAtCall - 1) * 100
            : null;
        const curMcap = outcome ? outcome.mcapAtClose : cur?.mcap;
        const lastUpdate = updates[updates.length - 1] ?? null;
        const status = statusOf({ call, updates, outcome });
        const detailHref = `/${locale}/token/${safeTokenSlug(call.symbol)}`;

        const card =
          "group relative flex flex-col rounded-md border border-[var(--cz-text-primary)] bg-card p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--cz-brand-primary)] hover:border-brand";

        return (
          <article
            key={call.id}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a,button")) return;
              window.location.href = detailHref;
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              if ((e.target as HTMLElement).closest("a,button")) return;
              window.location.href = detailHref;
            }}
            className={`${card} cursor-pointer transition-colors hover:border-brand`}
          >
            {/* CZ2.0 原型层级：$TICKER + 状态 | 大号涨跌 | 依据 | 更新 | meta | 操作 */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={detailHref}
                  className="font-display text-[17px] font-bold tracking-tight text-heading underline-offset-4 transition-colors hover:text-brand hover:underline"
                >
                  ${call.symbol}
                </Link>
                <p className="mt-0.5 truncate text-[11px] text-muted">
                  {call.tokenName} · {call.chain}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${STANCE_BADGE[call.stance]}`}>
                  {stanceLabel(call.stance, tr)}
                </span>
                {outcome ? (
                  <span className={`rounded border px-2 py-0.5 text-[11px] font-bold ${VERDICT_BADGE[outcome.verdict]}`}>
                    {verdictLabel(outcome.verdict, tr)}
                  </span>
                ) : (
                  <span className="rounded border border-line px-2 py-0.5 text-[11px] font-semibold text-muted">
                    {status === "expired" ? tr["status.expired"] : tr["status.open"]}
                  </span>
                )}
              </div>
            </div>

            {/* 研究以来价格变化（主指标，原型大数字） */}
            <div className="mt-4">
              <p className="text-[11px] text-muted">
                {locale === "en" ? "Price change since research" : "研究以来价格变化"}
              </p>
              {perf !== null ? (
                <p
                  className={`mt-0.5 font-mono text-[26px] font-bold leading-tight tabular-nums ${
                    perf >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {perf >= 0 ? "+" : ""}
                  {perf.toFixed(1)}%
                </p>
              ) : (
                <p className="mt-0.5 font-mono text-[26px] font-bold text-muted">—</p>
              )}
              {/* 利益披露：持仓收益（成本价 → 现价），仅真实持仓中显示 */}
              {!outcome &&
                call.disclosure.position === "holding" &&
                (call.disclosure.entryPrice ?? 0) > 0 &&
                curPrice !== undefined &&
                (() => {
                  const pnl = (curPrice / (call.disclosure.entryPrice as number) - 1) * 100;
                  return (
                    <p
                      className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
                        pnl >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                      }`}
                      title={`${tr.positionPnl} · 成本 ${formatPrice(call.disclosure.entryPrice as number)}`}
                    >
                      {tr.positionPnl} {pnl >= 0 ? "+" : ""}
                      {pnl.toFixed(1)}%
                    </p>
                  );
                })()}
            </div>

            {/* 判断依据 */}
            <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-muted">{call.thesis}</p>

            {/* 最新 Update（一行） */}
            {lastUpdate ? (
              <p className="mt-2 line-clamp-1 text-[12px] text-muted">
                ✎ {fmtCalledAt(lastUpdate.at)} ·{" "}
                {lastUpdate.type === "thesis-change" ? `↺ ${tr.thesisChanged}：` : ""}
                {plainSnippet(lastUpdate.content)}
              </p>
            ) : (
              <p className="mt-2 text-[12px] italic text-muted/70">✎ {tr.noUpdates}</p>
            )}

            {/* meta 数据行：判断时间 · 判断价 · 判断市值 · 现价 */}
            <p className="mt-3 font-mono text-[11px] tabular-nums text-muted">
              {fmtCalledAt(call.calledAt)} · {formatPrice(call.priceAtCall)} · M{formatMcap(call.mcapAtCall)}
              {curPrice !== undefined && !outcome ? ` · ${locale === "en" ? "now" : "现价"} ${formatPrice(curPrice)}` : ""}
            </p>

            {/* 披露与历史标记（保留全部） */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <DisclosureBadges record={{ call, updates, outcome }} labels={disclosureLabelsOf(tr)} />
              {call.isHistorical && (
                <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                  ⚑ {tr.historical}
                </span>
              )}
            </div>

            {/* 底部操作 */}
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
              <span className="flex shrink-0 items-center gap-2">
                <CopyCa address={call.contractAddress} />
                <ShareCallButton id={call.id} symbol={call.symbol} compact />
              </span>
              <Link
                href={detailHref}
                title={locale === "en" ? `View ${call.symbol} calls` : `查看 ${call.symbol} 完整判断`}
                className="ml-auto min-w-0 truncate text-[12px] text-brand underline-offset-4 transition-colors hover:underline"
              >
                {call.chain.toUpperCase()} · {locale === "en" ? "Full thesis" : "完整判断"} →
              </Link>
            </div>
          </article>
        );
      })}

      {/* 看板入口卡片 */}
      <Link
        href={viewAllHref}
        className="group flex min-h-[220px] flex-col rounded-md border border-[var(--cz-text-primary)] bg-card p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--cz-brand-primary)] hover:border-brand"
      >
        <div>
          <div className="font-serif text-[17px] font-bold text-[var(--cz-text-primary)]">{boardTitle}</div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            {locale === "en"
              ? "Every call, update and outcome — the full log."
              : "每一次判断、更新与复盘，全部留痕。"}
          </p>
        </div>
        <div className="flex flex-1 items-center">
          <RisingTrend />
        </div>
        <div className="w-full border-t border-[var(--cz-text-primary)]/25 pt-3">
          <span className="inline-block font-mono text-[12px] text-[var(--cz-brand-primary)] transition-transform duration-200 group-hover:translate-x-1">
            {locale === "en" ? "View all" : "查看完整看板"} →
          </span>
        </div>
      </Link>
    </div>
  );
}

/** 复制 CA 按钮：点击复制，1.6s 后恢复 */
function CopyCa({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = address;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      className={`whitespace-nowrap rounded-md border px-3 py-1.5 font-mono text-[11px] transition-all duration-200 ${
        copied
          ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-dashed border-[var(--cz-text-primary)]/60 text-[var(--cz-text-primary)]/80 hover:border-[var(--cz-brand-primary)] hover:text-[var(--cz-brand-primary)]"
      }`}
      aria-live="polite"
    >
      {copied ? "✓ 已复制" : "📋 复制 CA"}
    </button>
  );
}

/** 手绘「一路向上」装饰走势图 */
function RisingTrend() {
  const pts = "8,74 34,68 58,72 84,56 110,62 136,42 162,48 186,26 206,14";
  const area = `8,84 ${pts} 212,84`;
  return (
    <svg viewBox="0 0 220 88" className="dash-trend mt-4 w-full" role="img" aria-label="持续向上的走势示意">
      <g fill="#2a2230" opacity=".18">
        <circle cx="34" cy="80" r="1.3" /><circle cx="84" cy="80" r="1.3" />
        <circle cx="136" cy="80" r="1.3" /><circle cx="186" cy="80" r="1.3" />
      </g>
      <polygon points={area} fill="rgba(22,163,74,.10)" />
      <polyline
        className="line"
        points={pts}
        fill="none"
        stroke="#16a34a"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M196 22 L212 10 M212 10 h-8 M212 10 v8"
        fill="none"
        stroke="var(--cz-brand-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
