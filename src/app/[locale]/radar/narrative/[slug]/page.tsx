/**
 * [locale]/radar/narrative/[slug] —— 叙事详情页
 * 区块：头部（H1+阶段徽章）→ 关键指标 → 30 天热度曲线 → 分数构成（可解释性）
 *      → 叙事解读（AI 摘要，无则回退管理员描述）→ 关联代币表 → 署名与免责。
 * SEO：每叙事每语言独立 title/description/canonical/hreflang/OG；Dataset + BreadcrumbList。
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/Container";
import LifecycleBadge from "@/components/radar/LifecycleBadge";
import HeatChart from "@/components/radar/HeatChart";
import RadarFooter from "@/components/radar/RadarFooter";
import CopyCaButton from "@/components/dashboard/CopyCaButton";
import FeedbackWidget from "@/components/radar/FeedbackWidget";
import SocialPanel from "@/components/radar/SocialPanel";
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

export function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string };
}): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const d = getNarrativeDetail(params.slug);
  if (!d) return { title: "Narrative not found" };
  const t = getDictionary(locale);
  const name = locale === "en" ? d.name_en : d.name_zh;
  const title =
    locale === "en"
      ? `${d.name_en} Narrative: Heat ${d.heat.toFixed(0)}, ${t.radar.lifecycle[d.lifecycle]} | MemeRadar`
      : `${d.name_zh}（${d.name_en}）叙事热度 ${d.heat.toFixed(0)} · ${t.radar.lifecycle[d.lifecycle]} | MemeRadar`;
  const description =
    locale === "en"
      ? `${d.name_en} meme narrative on MemeRadar: live heat score, lifecycle stage, 30-day heat history and ${d.tokenCount} linked tokens with 24h performance. Data: DexScreener · GeckoTerminal.`
      : `${d.name_zh}叙事在 MemeRadar 的实时热度、生命周期阶段、30 天热度走势与 ${d.tokenCount} 个关联代币的 24h 表现。数据：DexScreener · GeckoTerminal。`;
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/radar/narrative/${d.slug}`,
      languages: {
        zh: `/zh/radar/narrative/${d.slug}`,
        en: `/en/radar/narrative/${d.slug}`,
        "x-default": `/zh/radar/narrative/${d.slug}`,
      },
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function NarrativePage({
  params,
}: {
  params: { locale: string; slug: string };
}) {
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
      temporalCoverage: d.series.length >= 2 ? undefined : undefined,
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

  const factorRows = d.factors
    ? ([
        [r.detail.factorVolume, d.factors.volume],
        [r.detail.factorChange, d.factors.change],
        [r.detail.factorLiquidity, d.factors.liquidity],
        [r.detail.factorCount, d.factors.tokenCount],
        [r.detail.factorBoost, d.factors.boost],
      ] as Array<[string, number]>)
    : [];

  return (
    <Container className="py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Link href={`/${locale}/radar`} className="text-xs text-muted transition-colors hover:text-heading">
        ← {r.detail.back}
      </Link>

      {/* 头部 */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-heading">{name}</h1>
        <LifecycleBadge lifecycle={d.lifecycle} label={r.lifecycle[d.lifecycle]} title={r.lifecycleDesc[d.lifecycle]} size="md" />
        <span className="rounded-full border border-line px-2.5 py-0.5 text-[10.5px] text-muted">{d.category}</span>
      </div>
      <p className="mt-2 text-sm text-muted">{r.lifecycleDesc[d.lifecycle]}</p>

      {/* 关键指标 */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          [r.detail.heatNow, d.heat.toFixed(1)],
          [r.detail.volume24h, fmtCompact(d.volume24h)],
          [r.detail.mcapSum, d.mcapSum ? fmtCompact(d.mcapSum) : "—"],
          [r.detail.liquiditySum, fmtCompact(d.liquiditySum)],
          [`${r.detail.tokenCount} · ${r.detail.scored}`, `${d.scoredCount}/${d.tokens.length}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-white/60 p-3.5 dark:bg-white/[0.03]">
            <p className="text-[10.5px] text-muted">{label}</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-heading">{value}</p>
          </div>
        ))}
      </div>

      {/* 热度曲线 */}
      {d.series.length >= 2 && (
        <section className="mt-8 rounded-xl border border-line bg-white/60 p-4 dark:bg-white/[0.03]">
          <h2 className="text-sm font-bold text-heading">{r.detail.heatChart}</h2>
          <div className="mt-3">
            <HeatChart series={d.series} ariaLabel={r.detail.heatChartAria} />
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">{r.detail.heatRelativeNote}</p>
        </section>
      )}

      {/* 分数构成 */}
      {factorRows.length > 0 && (
        <section className="mt-6 rounded-xl border border-line bg-white/60 p-4 dark:bg-white/[0.03]">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-bold text-heading">{r.detail.whyTitle}</h2>
            <Link href={`/${locale}/radar/methodology`} className="text-[11px] text-accent hover:underline">
              {r.detail.methodologyLink}
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {factorRows.map(([label, v]) => (
              <div key={label} className="flex items-center gap-3">
                <span className="w-28 shrink-0 text-[11px] text-muted">{label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                  <span className="block h-full rounded-full bg-accent/80" style={{ width: `${Math.round(v * 100)}%` }} />
                </span>
                <span className="w-10 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted">{v.toFixed(2)}</span>
              </div>
            ))}
          </div>
          {/* P2-4：数据可信度与成交量集中度（算法 v1.0 起记录） */}
          {(d.credibility || d.concentration) && (
            <div className="mt-4 grid gap-3 border-t border-dashed border-line pt-3 sm:grid-cols-2">
              {d.credibility && (
                <div>
                  <p className="text-[11px] font-bold text-heading">
                    {r.detail.credibility}
                    {d.algo && <span className="ml-1.5 font-mono font-normal text-muted">{d.algo}</span>}
                  </p>
                  <p className="mt-1 text-[11px] tabular-nums text-muted">
                    {locale === "en" ? "Direct coverage" : "直接行情覆盖"} {Math.round(d.credibility.dexShare * 100)}%
                    {" · "}
                    {locale === "en" ? "null ratio" : "空值率"} {Math.round(d.credibility.nullVolShare * 100)}%
                  </p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{r.detail.credibilityHint}</p>
                </div>
              )}
              {d.concentration && (
                <div>
                  <p className="text-[11px] font-bold text-heading">{r.detail.concentration}</p>
                  <p className="mt-1 text-[11px] tabular-nums text-muted">
                    Top1 {Math.round(d.concentration.top1 * 100)}% · Top3 {Math.round(d.concentration.top3 * 100)}%
                  </p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{r.detail.concentrationHint}</p>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-[10.5px] leading-relaxed text-muted">{r.detail.whyNote}</p>
        </section>
      )}

      {/* 叙事解读（AI 摘要 / 管理员描述回退） */}
      <section className="mt-6 rounded-xl border border-line bg-white/60 p-5 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-sm font-bold text-heading">{r.detail.summaryTitle}</h2>
          {summary && (
            <span className="text-[10px] text-muted">
              {r.detail.aiGenerated}
              {d.summary_asof ? ` · ${r.detail.dataAsof} ${d.summary_asof}` : ""}
            </span>
          )}
        </div>
        {summary ? (
          <p className="mt-3 whitespace-pre-line text-sm leading-[1.8] text-body">{summary}</p>
        ) : desc ? (
          <p className="mt-3 text-sm leading-[1.8] text-body">{desc}</p>
        ) : (
          <p className="mt-3 text-sm text-muted">{r.detail.noSummary}</p>
        )}
      </section>

      {/* 关联代币 */}
      <section className="mt-6">
        <h2 className="text-sm font-bold text-heading">{r.detail.tokensTitle}</h2>
        <p className="mt-1 text-[11px] text-muted">{r.detail.tokensNote}</p>
        {d.tokens.length === 0 ? (
          <p className="mt-3 rounded-xl border border-line bg-white/60 px-4 py-8 text-center text-sm text-muted dark:bg-white/[0.03]">
            {r.detail.noTokens}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-black/[0.03] text-muted dark:bg-white/[0.04]">
                <tr>
                  <th className="px-3 py-2.5 font-medium">{r.detail.colToken}</th>
                  <th className="px-3 py-2.5 font-medium text-right">{r.detail.colPrice}</th>
                  <th className="px-3 py-2.5 font-medium text-right">{r.detail.colChange}</th>
                  <th className="px-3 py-2.5 font-medium text-right">{r.detail.colMcap}</th>
                  <th className="px-3 py-2.5 font-medium text-right">{r.detail.colVol}</th>
                  <th className="px-3 py-2.5 font-medium">{r.detail.colChain}</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {d.tokens.map((tk) => (
                  <tr key={`${tk.chain}:${tk.address}`} className="border-t border-line/60">
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-2">
                        {tk.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={tk.image_url} alt={`${tk.symbol} logo`} className="h-6 w-6 rounded-full object-cover" loading="lazy" />
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/5 text-[10px] text-muted dark:bg-white/10">
                            {tk.symbol.slice(0, 1)}
                          </span>
                        )}
                        <span>
                          <span className="flex items-center gap-1.5 font-bold text-heading">
                            {tk.symbol}
                            <CopyCaButton address={tk.address} />
                          </span>
                          <span className="block max-w-[160px] truncate text-[10px] text-muted">{tk.name}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtPrice(tk.price)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${(tk.change24h ?? 0) >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                      {tk.change24h === null ? "—" : `${tk.change24h >= 0 ? "+" : ""}${tk.change24h.toFixed(1)}%`}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{tk.mcap ? fmtCompact(tk.mcap) : "—"}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{tk.volume24h ? fmtCompact(tk.volume24h) : "—"}</td>
                    <td className="px-3 py-2.5 text-muted">
                      {tk.chain}
                      {tk.stale && (
                        <span
                          className="ml-1.5 rounded-full border border-amber-400/50 bg-amber-50 px-1.5 py-px text-[9.5px] text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
                          title={locale === "en" ? "Snapshot older than 1h — excluded from the current score" : "快照超过 1 小时未更新，暂不计入评分"}
                        >
                          {r.detail.stale}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <a
                        href={`https://dexscreener.com/${tk.chain}/${tk.address}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent hover:underline"
                      >
                        {r.detail.viewChart} ↗
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* V0.3：社交关注度（数据不足显示 Collecting/N/A） */}
      {(() => {
        const social = getSocialDetail(d.slug);
        return social ? <SocialPanel social={social} locale={locale} t={t} /> : null;
      })()}

      <FeedbackWidget slug={d.slug} labels={r.feedback} />

      <RadarFooter locale={locale} t={t} updatedAt={freshness} />
    </Container>
  );
}
