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
          ? "这里有我对加密项目的研究、看盘时记下的想法，也有用 AI 做产品、研究 AI 搜索的实践。"
          : "I write about crypto projects, market trends and what I learn building tools with AI."}
      />
      <EditorialArchive posts={posts} locale={locale} groupByYear />
      <div className="ed-method-note"><Kicker>{locale === "zh" ? "文章分类" : "Categories"}</Kicker><span>RESEARCH · NOTES · OPS & GEO</span></div>
    </div>
  );
}
