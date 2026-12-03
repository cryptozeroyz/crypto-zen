/**
 * [locale]/radar/briefs —— 每日叙事简报存档（阶段 3 骨架；阶段 4 起每日自动产出）
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/Container";
import RadarFooter from "@/components/radar/RadarFooter";
import RadarNav from "@/components/radar/RadarNav";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { getBriefs, getDataFreshness } from "@/lib/radar/queries";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  return {
    title: `${t.radar.briefs.title} | MemeRadar`,
    description: t.radar.briefs.intro,
    alternates: {
      canonical: `/${locale}/radar/briefs`,
      languages: { zh: "/zh/radar/briefs", en: "/en/radar/briefs", "x-default": "/zh/radar/briefs" },
    },
  };
}

export default function BriefsPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const r = t.radar;
  const briefs = getBriefs(locale);
  const freshness = getDataFreshness();

  return (
    <Container className="max-w-[760px] py-10 sm:py-14">
      <RadarNav locale={locale} t={t} />
      <p className="font-mono text-[11px] tracking-[0.2em] text-accent">{r.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-heading">{r.briefs.title}</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">{r.briefs.intro}</p>

      {briefs.length === 0 ? (
        <p className="mt-10 rounded-xl border border-line bg-white/60 px-4 py-10 text-center text-sm text-muted dark:bg-white/[0.03]">
          {r.briefs.empty}
        </p>
      ) : (
        <div className="mt-8 space-y-4">
          {briefs.map((b) => (
            <Link
              key={`${b.brief_date}-${b.lang}`}
              href={`/${locale}/radar/briefs/${b.brief_date}`}
              className="group block rounded-xl border border-line bg-white/60 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-sm dark:bg-white/[0.03]"
            >
              <header className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-base font-bold text-heading group-hover:text-accent">{b.brief_date}</h2>
                <span className="text-[11px] text-muted">
                  {r.detail.aiGenerated} · {r.detail.dataAsof} {b.data_asof}
                </span>
              </header>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">
                {b.content.slice(0, 220)}
                {b.content.length > 220 ? "…" : ""}
              </p>
              <span className="mt-2 inline-block text-xs text-accent">{r.briefs.readMore} →</span>
            </Link>
          ))}
        </div>
      )}

      <RadarFooter locale={locale} t={t} updatedAt={freshness} />
    </Container>
  );
}
