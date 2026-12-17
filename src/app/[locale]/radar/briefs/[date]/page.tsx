/**
 * [locale]/radar/briefs/[date] —— 每日简报详情页（永久存档，SSG 语义）
 * Article 结构化数据（作者/发布日期/数据截止），署名与免责齐全。
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/Container";
import RadarFooter from "@/components/radar/RadarFooter";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { getBriefByDate, getLeaderboard } from "@/lib/radar/queries";
import { briefTitle } from "@/lib/radar/display";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function generateMetadata({
  params,
}: {
  params: { locale: string; date: string };
}): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  if (!DATE_RE.test(params.date)) return { title: "Brief not found" };
  const t = getDictionary(locale);
  const title =
    locale === "en"
      ? `MemeRadar Daily Brief — ${params.date}`
      : `MemeRadar 每日叙事简报 — ${params.date}`;
  return {
    title,
    description: t.radar.briefs.intro,
    alternates: {
      canonical: `/${locale}/radar/briefs/${params.date}`,
      languages: {
        zh: `/zh/radar/briefs/${params.date}`,
        en: `/en/radar/briefs/${params.date}`,
        "x-default": `/zh/radar/briefs/${params.date}`,
      },
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function BriefDetailPage({
  params,
}: {
  params: { locale: string; date: string };
}) {
  if (!isLocale(params.locale)) notFound();
  if (!DATE_RE.test(params.date)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const r = t.radar;
  const brief = getBriefByDate(locale, params.date);
  if (!brief) notFound();
  const [leader, follower] = getLeaderboard();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: locale === "en" ? `MemeRadar Daily Brief — ${params.date}` : `MemeRadar 每日叙事简报 — ${params.date}`,
    datePublished: `${params.date}T08:00:00+08:00`,
    inLanguage: locale === "en" ? "en" : "zh-CN",
    author: { "@type": "Organization", name: "CryptoZen MemeRadar", url: `${siteConfig.url}/${locale}/radar` },
    publisher: { "@type": "Organization", name: "CryptoZen", url: siteConfig.url },
    mainEntityOfPage: `${siteConfig.url}/${locale}/radar/briefs/${params.date}`,
    isBasedOn: ["https://dexscreener.com", "https://www.geckoterminal.com"],
  };

  return (
    <Container className="max-w-[760px] py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Link href={`/${locale}/radar/briefs`} className="text-xs text-muted transition-colors hover:text-heading">
        ← {r.briefs.title}
      </Link>
      <article className="mt-4">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            {locale === "en" ? `Daily Brief — ${params.date}` : `每日叙事简报 — ${params.date}`}
          </h1>
          <p className="mt-2 text-[11px] text-muted">
            {r.detail.aiGenerated} · {r.detail.dataAsof} {brief.data_asof} · {r.attribution}
          </p>
        </header>
        <p className="ed-page-lead">{briefTitle(params.date, leader, follower, locale)}{follower ? (locale === "zh" ? `；${follower.name_zh}有 ${follower.tokenCount} 个代币计入，解读时要留意样本量。` : `; ${follower.name_en} has ${follower.tokenCount} scored tokens, so sample size matters.`) : ""}</p>
        <p className="mt-6 whitespace-pre-line text-[15px] leading-[1.9] text-body">{brief.content}</p>
      </article>
      <RadarFooter locale={locale} t={t} />
    </Container>
  );
}
