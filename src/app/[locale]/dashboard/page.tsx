import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TrackRecordClient from "@/components/dashboard/TrackRecordClient";
import { getTr } from "@/components/dashboard/tr";
import { readCallRecordsCached } from "@/lib/calls-store";
import { parseDashboardFilters } from "@/lib/dashboard-filters";
import { safeTokenSlug } from "@/lib/coin-format";
import { getDictionary, isLocale, locales, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  return {
    title: t.dashboard.title,
    description: t.dashboard.sub,
    alternates: {
      canonical: `/${locale}/dashboard`,
      languages: { zh: "/zh/dashboard", en: "/en/dashboard", "x-default": "/zh/dashboard" },
    },
    twitter: { card: "summary_large_image" },
  };
}

export const revalidate = 300;

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const tr = getTr(locale);
  const records = await readCallRecordsCached();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else if (value) query.set(key, value);
  }
  const initialFilters = parseDashboardFilters(query);

  /* 结构化数据：让检索系统知道这是一份可引用的研究记录清单 */
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: tr.title,
    description: tr.subtitle,
    url: `${siteConfig.url}/${locale}/dashboard`,
    inLanguage: locale === "en" ? "en" : "zh-CN",
    isPartOf: { "@type": "WebSite", name: "CryptoZen", url: siteConfig.url },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: records.length,
      itemListElement: records.slice(0, 20).map((record, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `${record.call.tokenName} (${record.call.symbol})`,
        url: `${siteConfig.url}/${locale}/token/${safeTokenSlug(record.call.symbol)}#call-${record.call.id}`,
      })),
    },
  };

  return (
    <div className="ui-app">
      <div className="ui-shell">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <header className="page-head">
          <div className="page-head__eyebrow">RESEARCH JOURNAL</div>
          <h1>{tr.title}</h1>
          <p>{tr.subtitle}</p>
        </header>
        <TrackRecordClient records={records} locale={locale} initialFilters={initialFilters} />
      </div>
    </div>
  );
}
