import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import EditorialLineChart from "@/components/editorial/EditorialLineChart";
import { Kicker, PageIntro, SectionHead, TextLink } from "@/components/editorial/EditorialPrimitives";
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

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const title = `${t.radar.title} ${t.radar.h1Suffix}`;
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
    <div className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageIntro eyebrow="RADAR" title={locale === "zh" ? "叙事热度与研究账本" : "Narrative heat & research ledger"} lead={r.intro} />
      <div className="ed-metrics">
        <div className="ed-metric"><span>{locale === "zh" ? "追踪代币" : "Tokens tracked"}</span><strong>{coverage.tokens}</strong></div>
        <div className="ed-metric"><span>{locale === "zh" ? "活跃叙事" : "Active narratives"}</span><strong>{coverage.narratives}</strong></div>
        <div className="ed-metric"><span>{locale === "zh" ? "数据更新" : "Last update"}</span><strong>{coverage.lastOkIngestAt ? new Date(coverage.lastOkIngestAt * 1000).toISOString().slice(11, 16) : "—"}</strong></div>
        <div className="ed-metric"><span>{locale === "zh" ? "采集状态" : "Collection"}</span><strong className={coverage.lastOkIngestAt ? "ed-up" : ""}>{coverage.lastOkIngestAt ? "NORMAL" : "WARMING"}</strong></div>
      </div>
      {lead && (
        <section className="ed-chart-wrap">
          <div className="ed-chart-head"><h2>{locale === "zh" ? lead.name_zh : lead.name_en}</h2><span>HEAT {lead.heat.toFixed(1)} · 24H {lead.heatDelta24h === null ? "—" : `${lead.heatDelta24h >= 0 ? "+" : ""}${lead.heatDelta24h.toFixed(1)}`}</span></div>
          <EditorialLineChart values={lead.spark} label={locale === "zh" ? `${lead.name_zh} 近 7 天热度` : `${lead.name_en} seven-day heat`} />
        </section>
      )}

      <div className="ed-archive-tools">
        <div className="ed-tabs" role="group" aria-label="category filter">
          <Link className="ed-tab" aria-pressed={!cat} href={qs({ cat: null })}>ALL</Link>
          {CATEGORIES.map((category) => <Link key={category} className="ed-tab" aria-pressed={cat === category} href={qs({ cat: category })}>{category.toUpperCase()}</Link>)}
        </div>
        <div className="ed-tabs" role="group" aria-label="chain filter">
          <Link className="ed-tab" aria-pressed={!chain} href={qs({ chain: null })}>{r.chainAll}</Link>
          {SUPPORTED_CHAINS.map((item) => <Link key={item} className="ed-tab" aria-pressed={chain === item} href={qs({ chain: item })}>{item.toUpperCase()}</Link>)}
        </div>
      </div>
      {chain && <p className="ed-method-note">{r.chainNote}</p>}

      <section className="ed-section" aria-labelledby="narrative-ledger-title">
        <SectionHead kicker="NARRATIVE LEDGER" title={locale === "zh" ? "叙事账本" : "Narrative ledger"} aside={<TextLink href={`/${locale}/radar/methodology`}>METHODOLOGY ↗</TextLink>} id="narrative-ledger-title" />
        {rows.length === 0 ? <p className="ed-empty">{r.warming}</p> : (
          <div className="ed-table-scroll">
            <table className="ed-ledger-table">
              <thead><tr><th>#</th><th>{r.colNarrative}</th><th>{r.colStage}</th><th>{r.colHeat}</th><th>{r.colVolume}</th><th>{r.colTokens}</th><th>7D</th></tr></thead>
              <tbody>
                {rows.map((row, index) => {
                  const social = socialBadges.get(row.slug);
                  return (
                    <tr key={row.slug}>
                      <td>{String(index + 1).padStart(2, "0")}</td>
                      <td><Link className="ed-token" href={`/${locale}/radar/narrative/${row.slug}`}>{locale === "zh" ? row.name_zh : row.name_en}<small>{row.category}{social && social.m24 > 0 ? ` · ${social.m24} mentions` : ""}</small></Link></td>
                      <td><LifecycleBadge lifecycle={row.lifecycle} label={r.lifecycle[row.lifecycle]} title={r.lifecycleDesc[row.lifecycle]} /></td>
                      <td><strong>{row.heat.toFixed(1)}</strong><small className="ed-token">{row.rankDelta24h === null || row.rankDelta24h === 0 ? "—" : `${row.rankDelta24h > 0 ? "▲" : "▼"}${Math.abs(row.rankDelta24h)}`}</small></td>
                      <td>{fmtCompact(row.volume24h)}</td>
                      <td>{row.tokenCount}</td>
                      <td><MiniSparkline values={row.spark} label={locale === "zh" ? `${row.name_zh} 近 7 天热度` : `${row.name_en} seven-day heat`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!cat && !chain && <HeatmapGrid rows={rows} locale={locale} t={t} />}
      {!cat && !chain && <RotationMatrix rows={getRotationMatrix()} locale={locale} t={t} />}
      {!cat && !chain && <MarketSocialMatrix rows={getMarketSocialMatrix()} locale={locale} t={t} />}
      <RadarFooter locale={locale} t={t} updatedAt={freshness} />
      <div className="ed-method-note"><TextLink href={`/${locale}/radar/briefs`}>{locale === "zh" ? "每日叙事简报" : "Daily narrative briefs"} ↗</TextLink><Kicker>{locale === "zh" ? "方法与数据说明" : "Methodology and data notes"}</Kicker></div>
    </div>
  );
}
