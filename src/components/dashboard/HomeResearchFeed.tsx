"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ResearchEventRow, { type ResearchPrice } from "@/components/dashboard/ResearchEventRow";
import { latestResearchEvent } from "@/lib/research-events";
import type { CallRecord } from "@/lib/calls";
import type { Locale } from "@/lib/i18n";

type Filter = "all" | "stance" | "closed" | "wrong";
type Prices = Record<string, ResearchPrice>;

export default function HomeResearchFeed({ records, locale }: { records: CallRecord[]; locale: Locale }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [hideHistorical, setHideHistorical] = useState(false);
  const [prices, setPrices] = useState<Prices>({});
  const addresses = useMemo(() => [...new Set(records.map((record) => record.call.contractAddress))], [records]);

  useEffect(() => {
    if (addresses.length === 0) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/market?type=prices&cas=${encodeURIComponent(addresses.join(","))}`);
        const json = await response.json();
        if (!cancelled && json?.prices) setPrices(json.prices);
      } catch {}
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [addresses]);

  const filtered = records.filter((record) => {
    if (hideHistorical && record.call.isHistorical) return false;
    const event = latestResearchEvent(record);
    if (filter === "stance") return Boolean(event.fromStance && event.toStance);
    if (filter === "closed") return Boolean(record.outcome);
    if (filter === "wrong") return record.outcome?.verdict === "wrong";
    return true;
  });

  const tabs: Array<[Filter, string, string]> = [
    ["all", "全部动态", "All activity"],
    ["stance", "立场变化", "Stance changes"],
    ["closed", "已复盘", "Reviewed"],
    ["wrong", "判断错误", "Mistakes"],
  ];

  return (
    <section id="watchlist" className="cz-home-feed" aria-labelledby="recent-research-title">
      <div className="cz-section-head">
        <h2 id="recent-research-title">{locale === "zh" ? "研究动态" : "Research log"}<em>{locale === "zh" ? "RESEARCH LOG" : "LATEST ACTIVITY"}</em></h2>
        <div className="cz-home-feed-tools">
          <label><input type="checkbox" checked={hideHistorical} onChange={(event) => setHideHistorical(event.target.checked)} />{locale === "zh" ? "隐藏历史补录" : "Hide historical"}</label>
          <Link href={`/${locale}/dashboard`}>{locale === "zh" ? "全部日志" : "All entries"} →</Link>
        </div>
      </div>
      <div className="cz-home-log-tabs" role="group" aria-label={locale === "zh" ? "研究动态筛选" : "Research activity filters"}>
        {tabs.map(([value, zh, en]) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{locale === "zh" ? zh : en}</button>
        ))}
      </div>
      {filtered.length > 0 ? filtered.map((record) => (
        <ResearchEventRow key={record.call.id} record={record} locale={locale} price={prices[record.call.contractAddress]} />
      )) : (
        <div className="cz-empty-results">
          <p>{locale === "zh" ? "没有匹配的研究记录。" : "No research entries match."}</p>
          <button type="button" onClick={() => { setFilter("all"); setHideHistorical(false); }}>{locale === "zh" ? "清除筛选" : "Clear filters"}</button>
        </div>
      )}
    </section>
  );
}
