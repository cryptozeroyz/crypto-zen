import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostArchive from "@/components/reading/PostArchive";
import { getAllPosts } from "@/lib/posts";
import { getDictionary, isLocale, locales, type Locale } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale).archive;
  return {
    title: t.title,
    description: t.lead,
    alternates: { canonical: `/${locale}/writing`, languages: { zh: "/zh/writing", en: "/en/writing", "x-default": "/zh/writing" } },
  };
}

export default function WritingPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = getDictionary(locale);
  const posts = getAllPosts(locale);

  return (
    <div className="ui-app">
      <div className="ui-shell">
        <header className="page-head">
          <div className="page-head__eyebrow">WRITING</div>
          <h1>{t.archive.title}</h1>
          <p>{t.archive.lead}</p>
        </header>
        <PostArchive
          posts={posts}
          locale={locale}
          labels={{
            searchPh: t.archive.searchPh,
            categories: t.archive.categories,
            all: t.archive.all,
            empty: t.archive.empty,
            count: t.archive.count,
            yearCount: t.archive.yearCount,
            readMinutes: t.archive.readMinutes,
            category: t.category,
          }}
        />
      </div>
    </div>
  );
}
