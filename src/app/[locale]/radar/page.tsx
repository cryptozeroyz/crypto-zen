/**
 * [locale]/radar —— MemeRadar 热度排行榜（公开首页即榜单）
 * 动态渲染（数据在 VPS 的 SQLite，构建机上不存在）；查询层有 30s 进程内缓存。
 * SEO：H1 含主题关键词 + 介绍段、ItemList 结构化数据、hreflang、独立 OG。
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/Container";
import LifecycleBadge from "@/components/radar/LifecycleBadge";
import RadarFooter from "@/components/radar/RadarFooter";
import RadarNav from "@/components/radar/RadarNav";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { getLeaderboard, getDataFreshness, getCoverageStats, getRotationMatrix, getMarketSocialMatrix, getSocialBadgeMap } from "@/lib/radar/queries";
import MarketSocialMatrix from "@/components/radar/MarketSocialMatrix";
import { SUPPORTED_CHAINS } from "@/lib/radar/chains";
import CoverageBar from "@/components/radar/CoverageBar";
import HeatmapGrid from "@/components/radar/HeatmapGrid";
import RotationMatrix from "@/components/radar/RotationMatrix";
import Sparkline from "@/components/radar/Sparkline";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const title = `${t.radar.title} ${t.radar.h1Suffix}`;
  return {
    title,
    description: t.radar.intro,
    alternates: {
      canonical: `/${locale}/radar`,
      languages: { zh: "/zh/radar", en: "/en/radar", "x-default": "/zh/radar" },
    },
    twitter: { card: "summary_large_image" },
  };
}

function fmtCompact(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

const CATEGORIES = ["ai", "animal", "culture", "people", "infra", "defi", "gaming"] as const;

export default function RadarPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: { cat?: string; chain?: string };
}) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const r = t.radar;

  const cat = CATEGORIES.includes(searchParams.cat as (typeof CATEGORIES)[number]) ? searchParams.cat! : null;
  const chain = (SUPPORTED_CHAINS as readonly string[]).includes(searchParams.chain ?? "")
    ? searchParams.chain!
    : null;
  const all = getLeaderboard(chain);
  const rows = cat ? all.filter((x) => x.category === cat) : all;
  const freshness = getDataFreshness();
  const socialBadges = getSocialBadgeMap();

  /* 组合筛选链接：保留另一个维度 */
  const qs = (next: { cat?: string | null; chain?: string | null }) => {
    const c = next.cat === undefined ? cat : next.cat;
    const ch = next.chain === undefined ? chain : next.chain;
    const parts = [c ? `cat=${c}` : "", ch ? `chain=${ch}` : ""].filter(Boolean);
    return `/${locale}/radar${parts.length ? `?${parts.join("&")}` : ""}`;
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: r.title,
    description: r.intro,
    numberOfItems: rows.length,
    itemListElement: rows.slice(0, 20).map((row, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: locale === "en" ? row.name_en : row.name_zh,
      url: `${siteConfig.url}/${locale}/radar/narrative/${row.slug}`,
    })),
  };

  return (
    <Container className="py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <RadarNav locale={locale} t={t} />

      <p className="font-mono text-[11px] tracking-[0.2em] text-accent">{r.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
        {r.title}
        <span className="mt-1 block text-base font-normal text-muted sm:text-lg">{r.h1Suffix.replace(/^—\s*/, "")}</span>
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">{r.intro}</p>

      <CoverageBar stats={getCoverageStats()} t={t} />

      {/* 筛选（服务端渲染，query 参数可索引）：叙事分类 × 链 */}
      <div className="mt-6 flex flex-wrap gap-1.5" role="group" aria-label="category filter">
        <Link
          href={qs({ cat: null })}
          className={`inline-flex min-h-[28px] items-center rounded-full border px-3.5 py-1.5 text-xs transition-colors ${!cat ? "border-accent font-bold text-accent" : "border-line text-muted hover:text-heading"}`}
        >
          {r.filterAll}
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c}
            href={qs({ cat: c })}
            className={`inline-flex min-h-[28px] items-center rounded-full border px-3.5 py-1.5 text-xs transition-colors ${cat === c ? "border-accent font-bold text-accent" : "border-line text-muted hover:text-heading"}`}
          >
            {c}
          </Link>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="chain filter">
        <Link
          href={qs({ chain: null })}
          className={`inline-flex min-h-[28px] items-center rounded-full border px-3.5 py-1.5 font-mono text-xs transition-colors ${!chain ? "border-accent font-bold text-accent" : "border-line text-muted hover:text-heading"}`}
        >
          {r.chainAll}
        </Link>
        {SUPPORTED_CHAINS.map((c) => (
          <Link
            key={c}
            href={qs({ chain: c })}
            className={`inline-flex min-h-[28px] items-center rounded-full border px-3.5 py-1.5 font-mono text-xs transition-colors ${chain === c ? "border-accent font-bold text-accent" : "border-line text-muted hover:text-heading"}`}
          >
            {c}
          </Link>
        ))}
        {chain && <span className="ml-1 text-[11px] text-muted">{r.chainNote}</span>}
      </div>

      {!cat && !chain && <HeatmapGrid rows={rows} locale={locale} t={t} />}

      {rows.length === 0 ? (
        <p className="mt-10 rounded-xl border border-line bg-white/60 px-4 py-10 text-center text-sm text-muted dark:bg-white/[0.03]">
          {r.warming}
        </p>
      ) : (
        <ol className="mt-6 space-y-2.5">
          {rows.map((row, i) => (
            <li key={row.slug}>
              <Link
                href={`/${locale}/radar/narrative/${row.slug}`}
                aria-label={`${r.viewDetail}: ${locale === "en" ? row.name_en : row.name_zh}`}
                className="group flex items-center gap-3 rounded-xl border border-line bg-white/60 px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-sm sm:gap-4 dark:bg-white/[0.03]"
              >
                <span className="w-6 shrink-0 text-center font-mono text-sm tabular-nums text-muted">{i + 1}</span>

                {/* 代表代币头像叠放 */}
                <span className="hidden shrink-0 -space-x-2 sm:flex" aria-hidden>
                  {row.tokenImages.length > 0 ? (
                    row.tokenImages.map((src) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={src} src={src} alt="" className="h-6 w-6 rounded-full border border-white object-cover dark:border-black" loading="lazy" />
                    ))
                  ) : (
                    <span className="h-6 w-6 rounded-full bg-black/5 dark:bg-white/10" />
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-heading group-hover:text-accent sm:text-base">
                    {locale === "en" ? row.name_en : row.name_zh}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    {row.tokenCount} {r.colTokens.toLowerCase()} · {fmtCompact(row.volume24h)} {r.colVolume}
                    {(() => {
                      const b = socialBadges.get(row.slug);
                      if (!b || b.m24 <= 0) return null;
                      return (
                        <span className="ml-2" title={r.social.badgeTitle}>
                          💬{b.m24}
                          {b.up === null ? "" : b.up ? <span className="text-emerald-600">↗</span> : <span className="text-red-500">↘</span>}
                        </span>
                      );
                    })()}
                  </span>
                </span>

                {/* 排名变化（24h） */}
                <span
                  className="hidden w-9 shrink-0 text-center font-mono text-[11px] tabular-nums sm:block"
                  title={r.rankChangeTitle}
                  aria-label={r.rankChangeTitle}
                >
                  {row.rankDelta24h === null || row.rankDelta24h === 0 ? (
                    <span className="text-muted">—</span>
                  ) : row.rankDelta24h > 0 ? (
                    <span className="text-emerald-600">▲{row.rankDelta24h}</span>
                  ) : (
                    <span className="text-red-500">▼{-row.rankDelta24h}</span>
                  )}
                </span>

                {/* 7 天迷你走势 */}
                <span className="hidden shrink-0 md:block">
                  <Sparkline points={row.spark} />
                </span>

                <span className="hidden w-28 shrink-0 sm:block" aria-hidden>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                    <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(2, row.heat)}%` }} />
                  </span>
                </span>

                <span className="w-14 shrink-0 text-right">
                  <span className="block text-base font-bold tabular-nums text-heading">{row.heat.toFixed(1)}</span>
                  {row.heatDelta24h !== null && (
                    <span className={`block text-[11px] tabular-nums ${row.heatDelta24h >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                      {row.heatDelta24h >= 0 ? "+" : ""}
                      {row.heatDelta24h.toFixed(1)}
                    </span>
                  )}
                </span>

                <span className="hidden w-16 shrink-0 justify-end sm:flex">
                  <LifecycleBadge
                    lifecycle={row.lifecycle}
                    label={r.lifecycle[row.lifecycle]}
                    title={r.lifecycleDesc[row.lifecycle]}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      {!cat && !chain && <RotationMatrix rows={getRotationMatrix()} locale={locale} t={t} />}

      {!cat && !chain && <MarketSocialMatrix rows={getMarketSocialMatrix()} locale={locale} t={t} />}

      <RadarFooter locale={locale} t={t} updatedAt={freshness} />
    </Container>
  );
}
