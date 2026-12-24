"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import ResearchEventRow, { type ResearchPrice } from "@/components/dashboard/ResearchEventRow";
import { getTr, mistakeLabel, ntLabel, stanceLabel, verdictLabel, type Tr } from "@/components/dashboard/tr";
import { computeStats } from "@/lib/calls-stats";
import { STANCES, VERDICTS, type CallRecord } from "@/lib/calls";
import {
  applyDashboardFilters,
  DASHBOARD_PAGE_SIZE,
  dashboardSearch,
  DEFAULT_DASHBOARD_FILTERS,
  mergeDashboardFilters,
  type DashboardFilters,
} from "@/lib/dashboard-filters";
import type { Locale } from "@/lib/i18n";

export { default as DisclosureBadges } from "@/components/dashboard/DisclosureBadges";

type Prices = Record<string, { priceUsd: number; mcap: number; change24h: number; imageUrl?: string }>;
type FilterPatch = Partial<DashboardFilters>;

export default function TrackRecordClient({ records, locale, initialFilters }: { records: CallRecord[]; locale: Locale; initialFilters: DashboardFilters }) {
  const tr = getTr(locale);
  const router = useRouter();
  const pathname = usePathname();
  const filters = initialFilters;
  const query = dashboardSearch(filters).slice(1);
  const filtered = useMemo(() => applyDashboardFilters(records, filters), [records, filters]);
  /* 列表与统计口径不同（统计默认排除历史记录），标题下直接说明，避免两处数字对不上 */
  const historicalInList = useMemo(
    () => filtered.filter((record) => record.call.isHistorical).length,
    [filtered]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / DASHBOARD_PAGE_SIZE));
  const safePage = Math.min(filters.page, totalPages);
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * DASHBOARD_PAGE_SIZE, safePage * DASHBOARD_PAGE_SIZE),
    [filtered, safePage],
  );
  const [prices, setPrices] = useState<Prices>({});
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const chains = useMemo(() => [...new Set(records.map((record) => record.call.chain))].sort(), [records]);
  const narratives = useMemo(() => [...new Set(records.map((record) => record.call.narrativeType))].sort(), [records]);

  const navigate = (patch: FilterPatch, options: { preservePage?: boolean; replace?: boolean } = {}) => {
    const next = mergeDashboardFilters(filters, patch, options.preservePage);
    const href = `${pathname}${dashboardSearch(next)}`;
    if (options.replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  };

  useEffect(() => {
    if (filters.page !== safePage) navigate({ page: safePage }, { preservePage: true, replace: true });
  });

  const openCas = useMemo(
    () => [...new Set(pageItems.filter((record) => !record.outcome).map((record) => record.call.contractAddress))],
    [pageItems],
  );

  useEffect(() => {
    if (openCas.length === 0) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/market?type=prices&cas=${encodeURIComponent(openCas.join(","))}`);
        const json = await response.json();
        if (!cancelled && json?.prices) setPrices(json.prices);
      } catch {}
    };
    void load();
    const timer = window.setInterval(() => void load(), 120_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [openCas]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("cz3-dashboard-return");
      if (!raw) return;
      const state = JSON.parse(raw) as { url?: unknown; scrollY?: unknown; callId?: unknown };
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (state.url !== currentUrl || typeof state.callId !== "string" || typeof state.scrollY !== "number") return;
      sessionStorage.removeItem("cz3-dashboard-return");
      requestAnimationFrame(() => {
        window.scrollTo({ top: state.scrollY as number });
        document.querySelector<HTMLAnchorElement>(`[data-call-id="${state.callId}"] .tr-event__title`)?.focus({ preventScroll: true });
      });
    } catch {}
  }, [query]);

  const rememberPosition = (callId: string) => {
    try {
      sessionStorage.setItem("cz3-dashboard-return", JSON.stringify({
        url: `${window.location.pathname}${window.location.search}`,
        scrollY: window.scrollY,
        callId,
      }));
    } catch {}
  };

  const statsRecords = filters.statsHistorical ? filtered : filtered.filter((record) => !record.call.isHistorical);
  const stats = computeStats(statsRecords);
  const resolved = statsRecords.filter((record) => record.outcome && record.outcome.verdict !== "unresolved").length;
  const historicalExcluded = filters.statsHistorical ? 0 : filtered.length - statsRecords.length;
  const verdictCount = (verdict: string) => statsRecords.filter((record) => record.outcome?.verdict === verdict).length;
  const mistakeCounts = statsRecords.reduce<Record<string, number>>((counts, record) => {
    const type = record.outcome?.mistakeType;
    if (type) counts[type] = (counts[type] ?? 0) + 1;
    return counts;
  }, {});

  const statusTabs = [
    ["all", tr.all],
    ["open", tr["status.open"]],
    ["expired", tr["status.expired"]],
    ["closed", tr["status.closed"]],
  ] as const;

  return (
    <div>
      <div className="tr-toolbar">
        <div className="tr-tabs" role="navigation" aria-label={tr.filterStatus}>
          {statusTabs.map(([value, label]) => {
            const next = { ...filters, status: value, verdict: value === "closed" ? filters.verdict : [], page: 1 };
            return (
              <Link key={value} href={`${pathname}${dashboardSearch(next)}`} className="tr-tab" aria-current={filters.status === value ? "page" : undefined} scroll={false}>
                {label}
              </Link>
            );
          })}
        </div>
        <button type="button" className="ui-btn ui-btn--sm tr-mobile-filter-btn" onClick={() => setMobileFiltersOpen(true)}>
          {locale === "zh" ? "筛选与排序" : "Filters & sort"}
        </button>
      </div>

      <div className="tr-desktop-filters">
        <FilterControls filters={filters} onChange={(patch) => navigate(patch)} chains={chains} narratives={narratives} tr={tr} locale={locale} idPrefix="desktop" />
      </div>

      <div className="tr-result-head">
        <h2>{locale === "zh" ? `${filtered.length} 条研究记录` : `${filtered.length} research entries`}</h2>
        {(query.length > 0) && <button type="button" className="tr-link-btn" onClick={() => router.push(pathname, { scroll: false })}>{tr.clear}</button>}
      </div>
      {historicalInList > 0 && (
        <p className="tr-note">
          {locale === "zh"
            ? `列表含 ${historicalInList} 条历史记录（非事前判断）；复盘统计默认不含，勾选「统计中纳入历史记录」后计入。`
            : `The list includes ${historicalInList} historical entries (not pre-calls); statistics exclude them unless you tick “Include historical entries”.`}
        </p>
      )}

      {pageItems.length === 0 ? (
        <div className="tr-empty">
          <p>{tr.empty}</p>
          <button type="button" className="ui-btn ui-btn--sm" onClick={() => router.push(pathname, { scroll: false })}>{tr.clear}</button>
        </div>
      ) : (
        <div className="tr-list">
          {pageItems.map((record) => (
            <ResearchEventRow key={record.call.id} record={record} locale={locale} price={prices[record.call.contractAddress] as ResearchPrice | undefined} onNavigate={rememberPosition} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="tr-pagination" aria-label={locale === "zh" ? "分页" : "Pagination"}>
          <button type="button" className="ui-btn ui-btn--sm" disabled={safePage <= 1} onClick={() => navigate({ page: safePage - 1 }, { preservePage: true })}>{tr.prev}</button>
          <span className="ui-mono">{tr.page.replace("{n}", String(safePage)).replace("{t}", String(totalPages))}</span>
          <button type="button" className="ui-btn ui-btn--sm" disabled={safePage >= totalPages} onClick={() => navigate({ page: safePage + 1 }, { preservePage: true })}>{tr.next}</button>
        </nav>
      )}

      <details className="tr-stats">
        <summary>{locale === "zh" ? "复盘统计" : "Post-mortem statistics"}<span>{locale === "zh" ? "仅统计当前筛选范围内的记录" : "Only entries in the current filter scope"}</span></summary>
        <div className="tr-stats__body">
          <label className="tr-stats__history">
            <input type="checkbox" checked={filters.statsHistorical} onChange={(event) => navigate({ statsHistorical: event.target.checked }, { preservePage: true })} />
            {locale === "zh" ? "统计中纳入历史记录" : "Include historical entries in statistics"}
          </label>
          <p className="tr-note">
            {locale === "zh"
              ? `当前样本 n=${statsRecords.length}${historicalExcluded > 0 ? `，已排除 ${historicalExcluded} 条历史记录` : ""}${stats.since ? `；${tr.since.replace("{d}", stats.since)}` : ""}。`
              : `Current sample n=${statsRecords.length}${historicalExcluded > 0 ? `; ${historicalExcluded} historical entries excluded` : ""}${stats.since ? `; ${tr.since.replace("{d}", stats.since)}` : ""}.`}
          </p>
          <div className="tr-stats__grid">
            <Stat label={tr.statTotal} value={stats.total} />
            <Stat label={tr.statOpen} value={stats.open} />
            <Stat label={tr.statExpired} value={stats.expired} />
            <Stat label={tr.statClosed} value={stats.closed} />
            <Stat label={tr["verdict.correct"]} value={verdictCount("correct")} />
            <Stat label={tr["verdict.partly"]} value={verdictCount("partly")} />
            <Stat label={tr["verdict.wrong"]} value={verdictCount("wrong")} />
            <Stat label={tr["verdict.unresolved"]} value={verdictCount("unresolved")} />
          </div>
          {resolved >= 5 ? (
            <div className="tr-stats__derived">
              <span>{tr.statWinRate}: <strong>{stats.winRate === null ? "—" : `${stats.winRate}%`}</strong> (n={resolved})</span>
              <span>{tr.statMedianReturn}: <strong>{stats.medianReturn === null ? "—" : `${stats.medianReturn >= 0 ? "+" : ""}${stats.medianReturn}%`}</strong> (n={stats.nReturn})</span>
              <span>{tr.statMedianDD}: <strong>{stats.nDrawdown >= 5 && stats.medianMaxDrawdown !== null ? `${stats.medianMaxDrawdown}%` : "—"}</strong> (n={stats.nDrawdown}{stats.nDrawdown < 5 ? (locale === "zh" ? "，样本不足" : ", small sample") : ""})</span>
            </div>
          ) : (
            <p className="tr-note">{resolved === 0 ? (locale === "zh" ? "暂无已判定样本" : "No decided outcomes") : `${tr.smallSample} (n=${resolved})`}</p>
          )}
          {Object.keys(mistakeCounts).length > 0 && (
            <div className="tr-mistakes">
              <h3>{locale === "zh" ? "误判类型" : "Mistake types"}</h3>
              <div className="tr-mistakes__list">
                {Object.entries(mistakeCounts).map(([type, count]) => <span className="tr-badge" key={type}>{mistakeLabel(type, locale)} · {count}</span>)}
              </div>
            </div>
          )}
          <p className="tr-note">{locale === "zh"
            ? "价格变化、方向判断与个人实际盈亏分列；未决记录不进入命中率分母。涨跌幅 = 复盘价 ÷ 判断时价 − 1；回撤 = 判断至复盘区间日线收盘序列的峰谷最大跌幅（峰值从判断时价起算），K 线不可用的记录不计入回撤样本。"
            : "Price change, directional correctness and personal P&L are separate; unresolved outcomes are excluded from the hit-rate denominator. Return = close price ÷ price at call − 1; drawdown = largest peak-to-trough drop on the daily closes between call and review (peak starts at the price at call); entries without usable candles are excluded from the drawdown sample."}</p>
        </div>
      </details>

      {mobileFiltersOpen && (
        <MobileFilters records={records} initial={filters} chains={chains} narratives={narratives} tr={tr} locale={locale} onClose={() => setMobileFiltersOpen(false)} onApply={(next) => {
          navigate({ ...next, page: 1 });
          setMobileFiltersOpen(false);
        }} />
      )}
    </div>
  );
}

function FilterControls({ filters, onChange, chains, narratives, tr, locale, idPrefix }: {
  filters: DashboardFilters;
  onChange: (patch: FilterPatch) => void;
  chains: string[];
  narratives: string[];
  tr: Tr;
  locale: Locale;
  idPrefix: string;
}) {
  return (
    <div className="tr-filters">
      <MultiFilter id={`${idPrefix}-chain`} label={tr.filterChain} values={filters.chain} options={chains.map((value) => [value, value])} onChange={(chain) => onChange({ chain })} />
      <MultiFilter id={`${idPrefix}-stance`} label={locale === "zh" ? "立场" : "Stance"} values={filters.stance} options={STANCES.map((value) => [value, stanceLabel(value, tr)])} onChange={(stance) => onChange({ stance })} />
      <MultiFilter id={`${idPrefix}-narrative`} label={tr.filterNarrative} values={filters.narrative} options={narratives.map((value) => [value, ntLabel(value, tr)])} onChange={(narrative) => onChange({ narrative })} />
      <MultiFilter id={`${idPrefix}-verdict`} label={tr.filterVerdict} values={filters.verdict} options={VERDICTS.map((value) => [value, verdictLabel(value, tr)])} onChange={(verdict) => onChange({ verdict })} />
      <label className="tr-select">
        <span>{locale === "zh" ? "补录" : "History"}</span>
        <select className="ui-select" value={filters.history} onChange={(event) => onChange({ history: event.target.value as DashboardFilters["history"] })}>
          <option value="all">{tr.all}</option>
          <option value="exclude">{locale === "zh" ? "隐藏历史记录" : "Hide historical entries"}</option>
          <option value="only">{locale === "zh" ? "只看历史记录" : "Historical only"}</option>
        </select>
      </label>
      <label className="tr-select">
        <span>{locale === "zh" ? "排序" : "Sort"}</span>
        <select className="ui-select" value={filters.sort} onChange={(event) => onChange({ sort: event.target.value as DashboardFilters["sort"] })}>
          <option value="activity">{locale === "zh" ? "按最近更新" : "Latest update"}</option>
          <option value="called">{locale === "zh" ? "按首次记录" : "First recorded"}</option>
        </select>
      </label>
    </div>
  );
}

function MultiFilter({ id, label, values, options, onChange }: {
  id: string;
  label: string;
  values: string[];
  options: [string, string][];
  onChange: (values: string[]) => void;
}) {
  return (
    <details className="tr-filter">
      <summary>{label}{values.length > 0 && <span>{values.length}</span>}</summary>
      <fieldset>
        <legend className="sr-only">{label}</legend>
        {options.map(([value, text]) => (
          <label key={value} htmlFor={`${id}-${value}`}>
            <input id={`${id}-${value}`} type="checkbox" checked={values.includes(value)} onChange={(event) => onChange(event.target.checked ? [...values, value] : values.filter((item) => item !== value))} />
            {text}
          </label>
        ))}
      </fieldset>
    </details>
  );
}

function MobileFilters({ records, initial, chains, narratives, tr, locale, onClose, onApply }: {
  records: CallRecord[];
  initial: DashboardFilters;
  chains: string[];
  narratives: string[];
  tr: Tr;
  locale: Locale;
  onClose: () => void;
  onApply: (filters: DashboardFilters) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const closeRef = useRef<HTMLButtonElement>(null);
  const count = applyDashboardFilters(records, draft).length;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <>
      <button type="button" className="tr-drawer-backdrop" aria-label={locale === "zh" ? "取消筛选" : "Cancel filters"} onClick={onClose} />
      <section className="tr-drawer" role="dialog" aria-modal="true" aria-labelledby="mobile-filter-title">
        <header>
          <h2 id="mobile-filter-title">{locale === "zh" ? "筛选与排序" : "Filters & sort"}</h2>
          <button ref={closeRef} type="button" className="tr-drawer__close" onClick={onClose} aria-label={locale === "zh" ? "关闭" : "Close"}>×</button>
        </header>
        <div className="tr-drawer__scroll">
          <label className="tr-select">
            <span>{tr.filterStatus}</span>
            <select className="ui-select" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as DashboardFilters["status"], verdict: event.target.value === "closed" ? draft.verdict : [] })}>
              <option value="all">{tr.all}</option>
              <option value="open">{tr["status.open"]}</option>
              <option value="expired">{tr["status.expired"]}</option>
              <option value="closed">{tr["status.closed"]}</option>
            </select>
          </label>
          <FilterControls filters={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} chains={chains} narratives={narratives} tr={tr} locale={locale} idPrefix="mobile" />
        </div>
        <footer>
          <button type="button" className="ui-btn" onClick={() => setDraft(DEFAULT_DASHBOARD_FILTERS)}>{tr.clear}</button>
          <button type="button" className="ui-btn ui-btn--primary" onClick={() => onApply(draft)}>{locale === "zh" ? `查看 ${count} 条` : `View ${count} entries`}</button>
        </footer>
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="tr-stat"><span>{label}</span><strong>{value}</strong></div>;
}
