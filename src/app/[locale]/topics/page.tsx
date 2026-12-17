import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getTr, ntLabel } from "@/components/dashboard/tr";
import { readCallRecordsCached } from "@/lib/calls-store";
import { isLocale, locales, type Locale } from "@/lib/i18n";

export const revalidate = 300;

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "en" ? "Research Topics — Memecoin Narratives" : "研究主题 · Memecoin 叙事聚合",
    description: locale === "en"
      ? "Memecoin research organized by narrative: meme culture, event-driven, AI, utility and more."
      : "按叙事主题组织的 Memecoin 研究：Meme 文化、事件驱动、AI、应用叙事等。",
    alternates: { canonical: `/${locale}/topics`, languages: { zh: "/zh/topics", en: "/en/topics", "x-default": "/zh/topics" } },
  };
}

export default async function TopicsPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const tr = getTr(locale);
  const records = await readCallRecordsCached();
  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.call.narrativeType, (counts.get(record.call.narrativeType) ?? 0) + 1);
  const topics = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="ed-shell">
      <PageIntro
        eyebrow="RESEARCH TOPICS"
        title={locale === "en" ? "Research Topics" : "研究主题"}
        lead={locale === "en" ? "Calls grouped by narrative — pick a theme to see every judgment on the record." : "按叙事主题浏览全部判断，每个主题下都是留痕可查的研究记录。"}
      />
      {topics.map(([topic, count], index) => (
        <Link className="ed-archive-row" key={topic} href={`/${locale}/topics/${topic}`}>
          <span className="ed-date">{String(index + 1).padStart(2, "0")}</span>
          <span className="ed-category">{topic}</span>
          <span className="ed-archive-title">{ntLabel(topic, tr)}</span>
          <span className="ed-readtime">{count} {locale === "en" ? "calls" : "条判断"} →</span>
        </Link>
      ))}
    </div>
  );
}
