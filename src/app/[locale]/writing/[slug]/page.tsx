/**
 * [locale]/writing/[slug]/page.tsx —— 文章详情页
 * 研究报告：披露组件 + 封面图 + DexScreener K 线 + 正文；
 * 其他分类：披露组件 + 标题 + 正文。
 * 桌面端右侧悬浮目录；英文版缺失时展示提示并提供中文版链接。
 * OG 分享图由同目录 opengraph-image.tsx 自动生成。
 */

import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts, getPostBySlug, getAdjacentPosts } from "@/lib/posts";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { safeTokenSlug } from "@/lib/coin-format";
import { formatDate } from "@/lib/utils";
import Container from "@/components/Container";
import DexChart from "@/components/DexChart";
import Toc from "@/components/Toc";
import Disclosure from "@/components/Disclosure";
import RandomPostButton from "@/components/RandomPostButton";
import ReadingTracker from "@/components/ReadingTracker";
import BookmarkButton from "@/components/BookmarkButton";

/** 构建期生成全部文章路径（英文缺失的文章在渲染时给出提示页） */
export function generateStaticParams() {
  return getAllPosts("zh").map((post) => ({ slug: post.slug }));
}

/** 只允许访问已生成的文章，其余直接 404 */
export const dynamicParams = false;

/** 每篇文章独立的 SEO 元数据（og:image 由 opengraph-image.tsx 生成） */
export function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string };
}): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const post = getPostBySlug(params.slug, locale);
  if (!post) return { title: "404" };

  const zhUrl = `/zh/writing/${post.slug}`;
  const enUrl = `/en/writing/${post.slug}`;

  return {
    title: post.title,
    description: post.excerpt,
    alternates: {
      canonical: `/${locale}/writing/${post.slug}`,
      languages: { zh: zhUrl, en: enUrl, "x-default": zhUrl },
    },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      publishedTime: post.date,
      tags: post.tags,
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function PostPage({
  params,
}: {
  params: { locale: string; slug: string };
}) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);

  const post = getPostBySlug(params.slug, locale);

  // 该语言版本不存在（尚未翻译）时，展示提示并提供中文版
  if (!post) {
    return (
      <Container size="content" className="py-24 text-center sm:py-32">
        <h1 className="text-2xl font-bold tracking-tight text-heading">
          {t.post.notTranslatedTitle}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          {t.post.notTranslatedBody}
        </p>
        <Link
          href={`/zh/writing/${params.slug}`}
          className="mt-8 inline-block font-medium text-accent underline-offset-4 hover:underline dark:text-accent-mint"
        >
          {t.post.readZhVersion}
        </Link>
      </Container>
    );
  }

  const { prev, next } = getAdjacentPosts(post.slug, locale);

  /* 相关判断（内链到 /token/[symbol]）：frontmatter tokens 匹配 symbol 或 CA */
  const postTokens = (post.tokens ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  let relatedCalls: { symbol: string; tokenName: string }[] = [];
  if (postTokens.length > 0) {
    try {
      const fs = require("fs");
      const raw = fs.readFileSync("content/calls.json", "utf8");
      const list = JSON.parse(raw) as Array<{ call: { symbol: string; tokenName: string; contractAddress: string } }>;
      const seen = new Set<string>();
      relatedCalls = list
        .filter((r) => {
          const sym = r.call.symbol.toLowerCase();
          const addr = r.call.contractAddress.toLowerCase();
          return postTokens.some((t) => t === sym || t === addr) && !seen.has(sym) && (seen.add(sym), true);
        })
        .map((r) => ({ symbol: r.call.symbol, tokenName: r.call.tokenName }));
    } catch {
      /* 无数据 */
    }
  }
  const isResearch = post.category === "research";

  // 文章结构化数据（供搜索引擎理解）
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: locale === "en" ? "Home" : "首页", item: `${siteConfig.url}/${locale}` },
      { "@type": "ListItem", position: 2, name: locale === "en" ? "Writing" : "文章", item: `${siteConfig.url}/${locale}/writing` },
      { "@type": "ListItem", position: 3, name: post.title, item: `${siteConfig.url}/${locale}/writing/${post.slug}` },
    ],
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    image: `${siteConfig.url}/${locale}/writing/${post.slug}/opengraph-image`,
    description: post.excerpt,
    datePublished: post.date,
    ...(post.updated ? { dateModified: post.updated } : {}),
    inLanguage: locale === "en" ? "en" : "zh-CN",
    author: { "@type": "Person", name: "CryptoZen" },
    keywords: post.tags.join(","),
  };

  return (
    <article className="py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <Container size="site">
        {/* 阅读记录器：把当前文章写入本地阅读历史 */}
        <ReadingTracker slug={post.slug} />
        <div className="flex justify-center gap-14">
          {/* 正文栏 */}
          <div className="w-full max-w-content">
            {relatedCalls.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line bg-card px-4 py-3 text-xs">
                <span className="font-semibold text-muted">{locale === "en" ? "Related calls:" : "相关判断："}</span>
                {relatedCalls.map((rc) => (
                  <Link
                    key={rc.symbol}
                    href={`/${locale}/token/${safeTokenSlug(rc.symbol)}`}
                    className="rounded-full border border-line px-2.5 py-0.5 font-medium text-accent transition-colors hover:border-accent dark:text-accent-mint"
                  >
                    {rc.tokenName}（{rc.symbol}）→
                  </Link>
                ))}
              </div>
            )}

            {/* 返回链接（首页文章区块）+ 随便看看（排除当前篇） */}
            <div className="flex items-center justify-between gap-4">
              <Link
                href={`/${locale}/#articles`}
                className="text-sm text-muted underline-offset-4 transition-colors hover:text-heading hover:underline"
              >
                {t.post.back}
              </Link>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  locale === "en" ? post.title : `【${post.title}】`
                )}&url=${encodeURIComponent(
                  `${siteConfig.url}/${locale}/writing/${post.slug}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-muted underline-offset-4 transition-colors hover:text-accent hover:underline dark:hover:text-accent-mint"
              >
                {t.post.shareToX}
              </a>
              <RandomPostButton
                slugs={getAllPosts(locale).map((p) => p.slug)}
                locale={locale}
                excludeSlug={post.slug}
                variant="ghost"
                labels={{
                  idle: t.articles.random,
                  drawing: t.articles.randomDrawing,
                  aria: t.articles.randomAria,
                }}
              />
            </div>

            {/* 文章头部 */}
            <header className="mt-8">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-accent px-2.5 py-1 font-medium text-white">
                  {t.category[post.category]}
                </span>
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-line px-2.5 py-1 text-muted"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <h1 className="mt-4 text-3xl font-bold leading-[1.25] tracking-tight text-heading sm:text-4xl">
                {post.title}
              </h1>

              <p className="mt-4 text-xs tabular-nums text-muted">
                <time dateTime={post.date}>{formatDate(post.date, locale)}</time>
                <span aria-hidden="true"> · </span>
                {t.post.minRead.replace("{n}", String(post.readingTime))}
                {post.updated && (
                  <>
                    <span aria-hidden="true"> · </span>
                    {t.post.updated}{" "}
                    <time dateTime={post.updated}>
                      {formatDate(post.updated, locale)}
                    </time>
                  </>
                )}
                <span aria-hidden="true"> · </span>
                CryptoZen
              </p>
              <div className="mt-3">
                <BookmarkButton
                  slug={post.slug}
                  labels={{
                    bookmark: t.reading.bookmark,
                    bookmarked: t.reading.bookmarked,
                    unbookmark: t.reading.unbookmark,
                  }}
                />
              </div>
            </header>

            {/* 免责声明 */}
            <Disclosure t={t} />

            {/* 封面图（研究报告） */}
            {isResearch && post.cover && (
              <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-line">
                {/* 封面可能是 SVG 或用户上传的图片，用原生 img 渲染 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.cover}
                  alt={`${post.title} cover`}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* DexScreener K 线（研究报告） */}
            {isResearch && post.dexScreener && (
              <DexChart url={post.dexScreener} title={post.title} liveLabel={t.post.liveChart} />
            )}

            {/* 正文 */}
            <div
              className="prose mt-8"
              dangerouslySetInnerHTML={{ __html: post.html }}
            />

            {/* 上一篇 / 下一篇 */}
            <nav
              aria-label="prev/next"
              className="mt-16 grid gap-6 sm:grid-cols-2"
            >
              {prev ? (
                <Link
                  href={`/${locale}/writing/${prev.slug}`}
                  className="group block no-underline"
                >
                  <span className="block text-xs text-muted">{t.post.prev}</span>
                  <span className="mt-1 block text-[15px] font-medium text-heading underline-offset-4 group-hover:underline">
                    {prev.title}
                  </span>
                </Link>
              ) : (
                <span aria-hidden="true" />
              )}
              {next ? (
                <Link
                  href={`/${locale}/writing/${next.slug}`}
                  className="group block text-right no-underline"
                >
                  <span className="block text-xs text-muted">{t.post.next}</span>
                  <span className="mt-1 block text-[15px] font-medium text-heading underline-offset-4 group-hover:underline">
                    {next.title}
                  </span>
                </Link>
              ) : (
                <span aria-hidden="true" />
              )}
            </nav>
          </div>

          {/* 桌面端悬浮目录 */}
          <div className="hidden xl:block">
            <div className="sticky top-24">
              <Toc items={post.toc} label={t.post.toc} />
            </div>
          </div>
        </div>
      </Container>
    </article>
  );
}
