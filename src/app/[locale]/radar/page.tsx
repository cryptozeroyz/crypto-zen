import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Table } from "@/components/ui";
import LineChart from "@/components/radar/LineChart";
import MiniSparkline from "@/components/dashboard/Sparkline";
import RadarFooter from "@/components/radar/RadarFooter";
import HeatmapGrid from "@/components/radar/HeatmapGrid";
import RotationMatrix from "@/components/radar/RotationMatrix";
import MarketSocialMatrix from "@/components/radar/MarketSocialMatrix";
import LifecycleBadge from "@/components/radar/LifecycleBadge";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { getLeaderboard, getDataFreshness, getCoverageStats, getRotationMatrix, getMarketSocialMatrix, getSocialBadgeMap } from "@/lib/radar/queries";
import { SUPPORTED_CHAINS } from "@/lib/radar/chains";
import { categoryLabel, formatHeatChange, formatSnapshotTime } from "@/lib/radar/display";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const title = t.radar.title;
  return {
    title,
    description: t.radar.intro,
    alternates: { canonical: `/${locale}/radar`, languages: { zh: "/zh/radar", en: "/en/radar", "x-default": "/zh/radar" } },
    twitter: { card: "summary_large_image" },
  };
}

function fmtCompact(value: number): string {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

const CATEGORIES = ["ai", "animal", "culture", "people", "infra", "defi", "gaming"] as const;

export default function RadarPage({ params, searchParams }: { params: { locale: string }; searchParams: { cat?: string; chain?: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const r = t.radar;
  const cat = CATEGORIES.includes(searchParams.cat as (typeof CATEGORIES)[number]) ? searchParams.cat! : null;
  const chain = (SUPPORTED_CHAINS as readonly string[]).includes(searchParams.chain ?? "") ? searchParams.chain! : null;
  const all = getLeaderboard(chain);
  const rows = cat ? all.filter((row) => row.category === cat) : all;
  const freshness = getDataFreshness();
  const coverage = getCoverageStats();
  const socialBadges = getSocialBadgeMap();
  const lead = rows[0];
  const qs = (next: { cat?: string | null; chain?: string | null }) => {
    const nextCat = next.cat === undefined ? cat : next.cat;
    const nextChain = next.chain === undefined ? chain : next.chain;
    const parts = [nextCat ? `cat=${nextCat}` : "", nextChain ? `chain=${nextChain}` : ""].filter(Boolean);
    return `/${locale}/radar${parts.length ? `?${parts.join("&")}` : ""}`;
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: r.title,
    description: r.intro,
    numberOfItems: rows.length,
    itemListElement: rows.slice(0, 20).map((row, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: locale === "en" ? row.name_en : row.name_zh,
      url: `${siteConfig.url}/${locale}/radar/narrative/${row.slug}`,
    })),
  };

  return (
    <div className="ui-app">
      <div className="ui-shell">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <header className="page-head">
          <div className="page-head__eyebrow">MEMERADAR</div>
          <h1>{locale === "zh" ? "MemeRadar 叙事雷达" : "MemeRadar · Narrative Heat Rankings"}</h1>
          <p>{r.intro}</p>
        </header>

        <div className="rd-metrics">
          <div className="rd-metric"><span>{locale === "zh" ? "跟踪代币" : "Tokens tracked"}</span><strong>{coverage.tokens}</strong></div>
          <div className="rd-metric"><span>{locale === "zh" ? "榜单叙事" : "Listed narratives"}</span><strong>{coverage.narratives}</strong></div>
          <div className="rd-metric"><span>{locale === "zh" ? "最近更新" : "Last update"}</span><strong>{formatSnapshotTime(coverage.lastOkIngestAt, locale)}</strong></div>
          <div className="rd-metric"><span>{locale === "zh" ? "采集状态" : "Collection"}</span><strong className={coverage.lastOkIngestAt ? "rd-live" : ""}>{coverage.lastOkIngestAt ? (locale === "zh" ? "采集正常" : "NORMAL") : (locale === "zh" ? "等待采集" : "WARMING")}</strong></div>
        </div>

        {lead && (
          <section className="rd-chart">
            <div className="rd-chart__head">
              <h2>{locale === "zh" ? lead.name_zh : lead.name_en}</h2>
              <span>{locale === "zh" ? "热度" : "Heat"} {lead.heat.toFixed(1)} {locale === "zh" ? "分" : "pts"} · {formatHeatChange(lead.heatDelta24h, locale)}</span>
            </div>
            <LineChart values={lead.spark} label={locale === "zh" ? `${lead.name_zh} 近 7 天热度` : `${lead.name_en} seven-day heat`} />
          </section>
        )}

        <div className="rd-filters">
          <div className="rd-tabs" role="group" aria-label="category filter">
            <Link className="rd-tab" aria-pressed={!cat} href={qs({ cat: null })}>ALL</Link>
            {CATEGORIES.map((category) => <Link key={category} className="rd-tab" aria-pressed={cat === category} href={qs({ cat: category })}>{categoryLabel(category, locale)}</Link>)}
          </div>
          <div className="rd-tabs" role="group" aria-label="chain filter">
            <Link className="rd-tab" aria-pressed={!chain} href={qs({ chain: null })}>{r.chainAll}</Link>
            {SUPPORTED_CHAINS.map((item) => <Link key={item} className="rd-tab" aria-pressed={chain === item} href={qs({ chain: item })}>{item.toUpperCase()}</Link>)}
          </div>
        </div>
        {chain && <p className="rd-note">{r.chainNote}</p>}

        <section className="rd-section" aria-labelledby="narrative-ledger-title">
          <div className="rd-section__head">
            <div>
              <div className="rd-section__kicker">NARRATIVE LEDGER</div>
              <h2 id="narrative-ledger-title">{locale === "zh" ? "叙事热度榜" : "Narrative heat rankings"}</h2>
            </div>
            <div className="rd-section__aside">
              <Link href={`/${locale}/radar/methodology`}>{locale === "zh" ? "查看评分方法" : "View methodology"} →</Link>
            </div>
          </div>
          {rows.length === 0 ? <p className="rd-empty">{r.warming}</p> : (
            <Table className="rd-table">
              <thead><tr><th>{locale === "zh" ? "排名" : "Rank"}</th><th>{r.colNarrative}</th><th>{locale === "zh" ? "所处阶段" : "Stage"}</th><th>{locale === "zh" ? "热度分" : "Heat"}</th><th>{locale === "zh" ? "24 小时成交量" : "24h volume"}</th><th>{locale === "zh" ? "代币数" : "Tokens"}</th><th>{locale === "zh" ? "近 7 天走势" : "7d trend"}</th></tr></thead>
              <tbody>
                {rows.map((row, index) => {
                  const social = socialBadges.get(row.slug);
                  return (
                    <tr key={row.slug}>
                      <td className="rd-rank">{String(index + 1).padStart(2, "0")}</td>
                      <td><Link className="rd-name" href={`/${locale}/radar/narrative/${row.slug}`}>{locale === "zh" ? row.name_zh : row.name_en}<small>{categoryLabel(row.category, locale)}{social && social.m24 > 0 ? (locale === "zh" ? ` · 24h 提及 ${social.m24} 次` : ` · ${social.m24} 24h mentions`) : ""}</small></Link></td>
                      <td><LifecycleBadge lifecycle={row.lifecycle} label={r.lifecycle[row.lifecycle]} title={r.lifecycleDesc[row.lifecycle]} /></td>
                      <td><span className="rd-heat">{row.heat.toFixed(1)}</span>{row.rankDelta24h === null || row.rankDelta24h === 0 ? null : <span className="rd-delta">{row.rankDelta24h > 0 ? "▲" : "▼"}{Math.abs(row.rankDelta24h)}</span>}</td>
                      <td className="rd-num">{fmtCompact(row.volume24h)}</td>
                      <td className="rd-num">{row.tokenCount}</td>
                      <td><MiniSparkline values={row.spark} label={locale === "zh" ? `${row.name_zh} 近 7 天热度` : `${row.name_en} seven-day heat`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </section>

        {!cat && !chain && <HeatmapGrid rows={rows} locale={locale} t={t} />}
        {!cat && !chain && <RotationMatrix rows={getRotationMatrix()} locale={locale} t={t} />}
        {!cat && !chain && <MarketSocialMatrix rows={getMarketSocialMatrix()} locale={locale} t={t} />}
        <p className="rd-note">{locale === "zh" ? "热度只反映当前样本的相对活跃程度，无法预测涨跌。Meme 币风险极高，请自行核实资料。" : "Heat reflects relative activity in the current sample and cannot predict price movement. Memecoins are extremely risky; verify independently."}</p>
        <RadarFooter locale={locale} t={t} updatedAt={freshness} />
        <div className="rd-back">
          <Link href={`/${locale}/radar/briefs`}>{locale === "zh" ? "每日叙事简报" : "Daily narrative briefs"} ↗</Link>
          <span className="ui-mono">{locale === "zh" ? "方法与数据说明" : "Methodology and data notes"}</span>
        </div>
      </div>
    </div>
  );
}
