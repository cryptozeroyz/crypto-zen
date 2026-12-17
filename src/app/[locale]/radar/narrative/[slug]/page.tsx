import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LifecycleBadge from "@/components/radar/LifecycleBadge";
import HeatChart from "@/components/radar/HeatChart";
import RadarFooter from "@/components/radar/RadarFooter";
import CopyCaButton from "@/components/dashboard/CopyCaButton";
import FeedbackWidget from "@/components/radar/FeedbackWidget";
import SocialPanel from "@/components/radar/SocialPanel";
import { Kicker, PageIntro, SectionHead, TextLink } from "@/components/editorial/EditorialPrimitives";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { getNarrativeDetail, getDataFreshness, getSocialDetail } from "@/lib/radar/queries";

export const dynamic = "force-dynamic";

function fmtCompact(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

function fmtPrice(p: number | null): string {
  if (p === null) return "—";
  if (p >= 1) return `$${p.toFixed(4)}`;
  if (p >= 0.0001) return `$${p.toFixed(6)}`;
  return `$${p.toFixed(10)}`;
}

export function generateMetadata({ params }: { params: { locale: string; slug: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const d = getNarrativeDetail(params.slug);
  if (!d) return { title: "Narrative not found" };
  const t = getDictionary(locale);
  const name = locale === "en" ? d.name_en : d.name_zh;
  const title = locale === "en"
    ? `${d.name_en} Narrative: Heat ${d.heat.toFixed(0)}, ${t.radar.lifecycle[d.lifecycle]} | MemeRadar`
    : `${d.name_zh}（${d.name_en}）叙事热度 ${d.heat.toFixed(0)} · ${t.radar.lifecycle[d.lifecycle]} | MemeRadar`;
  const description = locale === "en"
    ? `${d.name_en} meme narrative on MemeRadar: live heat score, lifecycle stage, 30-day heat history and ${d.tokenCount} linked tokens with 24h performance. Data: DexScreener · GeckoTerminal.`
    : `${d.name_zh}叙事在 MemeRadar 的实时热度、生命周期阶段、30 天热度走势与 ${d.tokenCount} 个关联代币的 24h 表现。数据：DexScreener · GeckoTerminal。`;
  return {
    title,
    description,
    alternates: { canonical: `/${locale}/radar/narrative/${d.slug}`, languages: { zh: `/zh/radar/narrative/${d.slug}`, en: `/en/radar/narrative/${d.slug}`, "x-default": `/zh/radar/narrative/${d.slug}` } },
    twitter: { card: "summary_large_image" },
  };
}

export default function NarrativePage({ params }: { params: { locale: string; slug: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const r = t.radar;
  const d = getNarrativeDetail(params.slug);
  if (!d) notFound();
  const name = locale === "en" ? d.name_en : d.name_zh;
  const summary = locale === "en" ? d.summary_en : d.summary_zh;
  const desc = locale === "en" ? d.desc_en : d.desc_zh;
  const freshness = getDataFreshness();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: `${name} — MemeRadar narrative heat`,
      description: r.intro,
      url: `${siteConfig.url}/${locale}/radar/narrative/${d.slug}`,
      creator: { "@type": "Organization", name: "CryptoZen", url: siteConfig.url },
      isBasedOn: ["https://dexscreener.com", "https://www.geckoterminal.com"],
      measurementTechnique: "Cross-sectional normalized weighted heat score (formula public at /radar/methodology)",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "MemeRadar", item: `${siteConfig.url}/${locale}/radar` },
        { "@type": "ListItem", position: 2, name, item: `${siteConfig.url}/${locale}/radar/narrative/${d.slug}` },
      ],
    },
  ];
  const factorRows = d.factors ? ([
    [r.detail.factorVolume, d.factors.volume],
    [r.detail.factorChange, d.factors.change],
    [r.detail.factorLiquidity, d.factors.liquidity],
    [r.detail.factorCount, d.factors.tokenCount],
    [r.detail.factorBoost, d.factors.boost],
  ] as Array<[string, number]>) : [];

  return (
    <div className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageIntro
        eyebrow={`RADAR / ${d.slug.toUpperCase()}`}
        title={<>{name} <LifecycleBadge lifecycle={d.lifecycle} label={r.lifecycle[d.lifecycle]} title={r.lifecycleDesc[d.lifecycle]} size="md" /></>}
        lead={r.lifecycleDesc[d.lifecycle]}
      />
      <div className="ed-metrics">
        {[
          [r.detail.heatNow, d.heat.toFixed(1)],
          [r.detail.volume24h, fmtCompact(d.volume24h)],
          [r.detail.mcapSum, d.mcapSum ? fmtCompact(d.mcapSum) : "—"],
          [r.detail.liquiditySum, fmtCompact(d.liquiditySum)],
        ].map(([label, value]) => <div className="ed-metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <div className="ed-method-note"><span>{locale === "zh" ? `共关联 ${d.tokens.length} 个代币，其中 ${d.scoredCount} 个计入评分` : `${d.tokens.length} linked tokens; ${d.scoredCount} included in scoring`}</span></div>

      {d.series.length >= 2 && (
        <section className="ed-chart-wrap">
          <div className="ed-chart-head"><h2>{r.detail.heatChart}</h2><TextLink href={`/${locale}/radar/methodology`}>{r.detail.methodologyLink}</TextLink></div>
          <HeatChart series={d.series} ariaLabel={r.detail.heatChartAria} />
          <p className="ed-method-note">{r.detail.heatRelativeNote}</p>
        </section>
      )}

      {factorRows.length > 0 && (
        <section className="ed-section">
          <SectionHead kicker="SCORE COMPOSITION" title={r.detail.whyTitle} aside={<TextLink href={`/${locale}/radar/methodology`}>{r.detail.methodologyLink}</TextLink>} />
          <div className="ed-factor-list">
            {factorRows.map(([label, value]) => (
              <div className="ed-factor-row" key={label}><span>{label}</span><span className="ed-factor-track"><span style={{ width: `${Math.round(value * 100)}%` }} /></span><strong>{value.toFixed(2)}</strong></div>
            ))}
          </div>
          {(d.credibility || d.concentration) && (
            <div className="ed-metrics">
              {d.credibility && <div className="ed-metric"><span>{locale === "zh" ? "数据覆盖情况" : "Data coverage"} {d.algo}</span><strong>{locale === "zh" ? `DexScreener 直接覆盖率 ${Math.round(d.credibility.dexShare * 100)}% · 缺失率 ${Math.round(d.credibility.nullVolShare * 100)}%` : `DexScreener direct coverage ${Math.round(d.credibility.dexShare * 100)}% · Missing ${Math.round(d.credibility.nullVolShare * 100)}%`}</strong><small>{r.detail.credibilityHint}</small></div>}
              {d.concentration && <div className="ed-metric"><span>{r.detail.concentration}</span><strong>{locale === "zh" ? `成交量占比最高的代币占 ${Math.round(d.concentration.top1 * 100)}%，前三名合计占 ${Math.round(d.concentration.top3 * 100)}%` : `Top token ${Math.round(d.concentration.top1 * 100)}% · Top three ${Math.round(d.concentration.top3 * 100)}%`}</strong><small>{r.detail.concentrationHint}</small></div>}
            </div>
          )}
          <p className="ed-method-note">{r.detail.whyNote}</p>
        </section>
      )}

      <section className="ed-section">
        <SectionHead kicker="NARRATIVE NOTE" title={r.detail.summaryTitle} aside={summary ? <span>{locale === "zh" ? `AI 解读基于 ${d.summary_asof ?? "当日"}（UTC+8）的快照，上方行情会继续更新。` : `AI analysis uses the ${d.summary_asof ?? "daily"} (UTC+8) snapshot; market data above continues to update.`}</span> : undefined} />
        <div className="ed-research-section">
          {summary ? <p>{summary}</p> : desc ? <p>{desc}</p> : <p className="ed-empty">{r.detail.noSummary}</p>}
        </div>
      </section>

      <section className="ed-section">
        <SectionHead kicker="LINKED TOKENS" title={r.detail.tokensTitle} aside={<span>{d.tokens.length}</span>} />
        <p className="ed-method-note">{r.detail.tokensNote}</p>
        {d.tokens.length === 0 ? <p className="ed-empty">{r.detail.noTokens}</p> : (
          <div className="ed-table-scroll">
            <table className="ed-ledger-table">
              <thead><tr><th>{r.detail.colToken}</th><th>{r.detail.colPrice}</th><th>{r.detail.colChange}</th><th>{r.detail.colMcap}</th><th>{r.detail.colVol}</th><th>{r.detail.colChain}</th><th /></tr></thead>
              <tbody>
                {d.tokens.map((token) => (
                  <tr key={`${token.chain}:${token.address}`}>
                    <td><span className="ed-token">{token.symbol}<small>{token.name}</small></span><CopyCaButton address={token.address} locale={locale} /></td>
                    <td>{fmtPrice(token.price)}</td>
                    <td className={(token.change24h ?? 0) >= 0 ? "ed-up" : "ed-down"}>{token.change24h === null ? "—" : `${token.change24h >= 0 ? "+" : ""}${token.change24h.toFixed(1)}%`}</td>
                    <td>{token.mcap ? fmtCompact(token.mcap) : "—"}</td>
                    <td>{token.volume24h ? fmtCompact(token.volume24h) : "—"}</td>
                    <td>{token.chain}{token.stale && <small className="ed-stage-watch" title={locale === "en" ? "Snapshot older than 1h — excluded from the current score" : "快照超过 1 小时未更新，暂不计入评分"}> · {r.detail.stale}</small>}</td>
                    <td><a href={`https://dexscreener.com/${token.chain}/${token.address}`} target="_blank" rel="noopener noreferrer">{r.detail.viewChart} ↗</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {(() => {
        const social = getSocialDetail(d.slug);
        return social ? <SocialPanel social={social} locale={locale} t={t} /> : null;
      })()}
      <FeedbackWidget slug={d.slug} labels={r.feedback} />
      <RadarFooter locale={locale} t={t} updatedAt={freshness} />
      <div className="ed-method-note"><Link href={`/${locale}/radar`}>← {r.detail.back}</Link><Kicker>{d.category}</Kicker></div>
    </div>
  );
}
