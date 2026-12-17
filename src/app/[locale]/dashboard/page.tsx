import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TrackRecordClient from "@/components/dashboard/TrackRecordClient";
import { PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getTr } from "@/components/dashboard/tr";
import { readCallRecordsCached } from "@/lib/calls-store";
import { parseDashboardFilters } from "@/lib/dashboard-filters";
import { getDictionary, isLocale, locales, type Locale } from "@/lib/i18n";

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

  return (
    <div className="ed-shell">
      <PageIntro eyebrow="RESEARCH JOURNAL" title={tr.title} lead={tr.subtitle} />
      <TrackRecordClient records={records} locale={locale} initialFilters={initialFilters} />
    </div>
  );
}
