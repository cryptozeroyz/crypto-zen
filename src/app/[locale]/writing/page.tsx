import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EditorialArchive from "@/components/editorial/EditorialArchive";
import { Kicker, PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getAllPosts } from "@/lib/posts";
import { isLocale, locales, type Locale } from "@/lib/i18n";

export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "zh" ? "研究与写作" : "Research & writing",
    description: locale === "zh" ? "项目研究、市场观察、研究方法与构建笔记。" : "Project research, market observations, methodology and building notes.",
    alternates: { canonical: `/${locale}/writing`, languages: { zh: "/zh/writing", en: "/en/writing", "x-default": "/zh/writing" } },
  };
}

export default function WritingPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const posts = getAllPosts(locale);
  return (
    <div className="ed-shell">
      <PageIntro
        eyebrow="WRITING"
        title={locale === "zh" ? "研究与写作" : "Research & writing"}
        lead={locale === "zh"
          ? "把项目研究、市场观察和构建方法放在同一份档案里。标题写下问题，正文保留证据与反例。"
          : "Project research, market observations and building notes in one archive. Each title asks a question; each essay keeps evidence and counterexamples."}
      />
      <EditorialArchive posts={posts} locale={locale} groupByYear />
      <div className="ed-method-note"><Kicker>{locale === "zh" ? "文章分类" : "Categories"}</Kicker><span>RESEARCH · NOTES · OPS & GEO</span></div>
    </div>
  );
}
