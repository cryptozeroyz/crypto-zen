import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import RadarFooter from "@/components/radar/RadarFooter";
import { PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { getBriefs, getDataFreshness, getLeaderboard } from "@/lib/radar/queries";
import { briefTitle } from "@/lib/radar/display";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  return {
    title: `${t.radar.briefs.title} | MemeRadar`,
    description: t.radar.briefs.intro,
    alternates: { canonical: `/${locale}/radar/briefs`, languages: { zh: "/zh/radar/briefs", en: "/en/radar/briefs", "x-default": "/zh/radar/briefs" } },
  };
}

export default function BriefsPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const r = t.radar;
  const briefs = getBriefs(locale);
  const freshness = getDataFreshness();
  const [leader, follower] = getLeaderboard();

  return (
    <div className="ed-shell">
      <PageIntro eyebrow="RADAR / DAILY BRIEFS" title={r.briefs.title} lead={r.briefs.intro} />
      {briefs.length === 0 ? <p className="ed-empty">{r.briefs.empty}</p> : briefs.map((brief) => (
        <Link className="ed-archive-row" key={`${brief.brief_date}-${brief.lang}`} href={`/${locale}/radar/briefs/${brief.brief_date}`}>
          <time className="ed-date">{brief.brief_date.replaceAll("-", ".")}</time>
          <span className="ed-category">Brief</span>
          <span className="ed-archive-title">
            {briefTitle(brief.brief_date, leader, follower, locale)}
            <small className="ed-archive-subtitle">{brief.content.slice(0, 220)}{brief.content.length > 220 ? "…" : ""}</small>
          </span>
          <span className="ed-readtime">{r.briefs.readMore} →</span>
        </Link>
      ))}
      <RadarFooter locale={locale} t={t} updatedAt={freshness} />
    </div>
  );
}
