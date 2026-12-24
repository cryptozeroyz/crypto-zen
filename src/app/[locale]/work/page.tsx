import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WorkCard from "@/components/works/WorkCard";
import { getDictionary, isLocale, locales, type Locale } from "@/lib/i18n";
import { readWorks } from "@/lib/works";

/** 作品总览：内容来自 content/works.json，改动随部署生效 */
export const revalidate = 3600;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale).works;
  return {
    title: t.title,
    description: t.lead,
    alternates: { canonical: `/${locale}/work`, languages: { zh: "/zh/work", en: "/en/work", "x-default": "/zh/work" } },
    twitter: { card: "summary_large_image" },
  };
}

export default function WorkPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = getDictionary(locale).works;
  const works = readWorks();

  return (
    <div className="ui-app">
      <div className="ui-shell">
        <header className="page-head">
          <div className="page-head__eyebrow">{t.eyebrow}</div>
          <h1>{t.title}</h1>
          <p>{t.lead}</p>
        </header>
        <section className="home-section" aria-label={t.all}>
          {works.length === 0 ? (
            <p>{t.empty}</p>
          ) : (
            <div className="work-grid">
              {works.map((work) => (
                <WorkCard key={work.id} work={work} locale={locale} labels={{ status: t.status, visit: t.visit }} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
