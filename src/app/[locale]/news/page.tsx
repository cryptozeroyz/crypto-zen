/**
 * [locale]/news —— 方程式新闻全频道独立页（静态壳 + 客户端数据）
 *
 * v2：接入 EquationNews 全部 15 个频道（MCP 协议，经 /api/market 代理），
 * 支持关键词搜索（近 30 天）与币种匹配 chips；120s 轮询。
 * 页面静态化，不新增 Vercel 函数；首页跑马灯仍走服务端 RSS（eqn.ts）。
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NewsBoard from "@/components/NewsBoard";
import NewsList from "@/components/NewsList";
import { PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getDictionary, isLocale, locales, type Locale } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  return {
    title: t.news.title,
    description: t.news.intro,
    /* 聚合第三方快讯，避免薄内容拉低整站质量评分 */
    robots: { index: false, follow: true },
    alternates: {
      canonical: `/${locale}/news`,
      languages: { zh: "/zh/news", en: "/en/news", "x-default": "/zh/news" },
    },
  };
}

export const revalidate = 120;

export default async function NewsPage({
  params,
}: {
  params: { locale: string };
}) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const t = getDictionary(locale);
  const { fetchEqnNews } = await import("@/lib/eqn");
  const mainItems = await fetchEqnNews(40);

  return (
    <div className="ed-shell">
      <PageIntro eyebrow="EQUATION NEWS" title={t.news.title} lead={t.news.intro} />
      <div className="ed-section">
        <NewsList items={mainItems} locale={locale} t={t} />
        <p className="ed-method-note">以上为综合频道直出内容 · 全部 15 频道与搜索见下方</p>
        <NewsBoard locale={locale} t={t} />
      </div>
      <p className="ed-method-note">{t.news.source}</p>
    </div>
  );
}
