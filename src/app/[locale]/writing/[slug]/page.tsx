import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts, getPostBySlug, getAdjacentPosts } from "@/lib/posts";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { safeTokenSlug } from "@/lib/coin-format";
import { readWorks, workName } from "@/lib/works";
import DexChart from "@/components/DexChart";
import ArticleToc from "@/components/reading/ArticleToc";
import RandomPostButton from "@/components/RandomPostButton";
import ReadingTracker from "@/components/ReadingTracker";
import ReadingProgress from "@/components/shell/ReadingProgress";
import BookmarkButton from "@/components/BookmarkButton";

export function generateStaticParams() {
  return getAllPosts("zh").map((post) => ({ slug: post.slug }));
}

export const dynamicParams = false;

export function generateMetadata({ params }: { params: { locale: string; slug: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const post = getPostBySlug(params.slug, locale);
  if (!post) return { title: "404" };
  const zhUrl = `/zh/writing/${post.slug}`;
  const enUrl = `/en/writing/${post.slug}`;
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/${locale}/writing/${post.slug}`, languages: { zh: zhUrl, en: enUrl, "x-default": zhUrl } },
    openGraph: { title: post.title, description: post.excerpt, type: "article", publishedTime: post.date, tags: post.tags },
    twitter: { card: "summary_large_image" },
  };
}

export default function PostPage({ params }: { params: { locale: string; slug: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const post = getPostBySlug(params.slug, locale);

  // 英文版缺失：给出回中文版的入口，而不是 404
  if (!post) {
    return (
      <div className="ui-app">
        <div className="ui-shell">
          <header className="page-head">
            <div className="page-head__eyebrow">WRITING</div>
            <h1>{t.post.notTranslatedTitle}</h1>
            <p>{t.post.notTranslatedBody}</p>
            <div className="article-actions">
              <Link className="ui-btn ui-btn--sm" href={`/zh/writing/${params.slug}`}>
                {t.post.readZhVersion}
              </Link>
            </div>
          </header>
        </div>
      </div>
    );
  }

  const { prev, next } = getAdjacentPosts(post.slug, locale);
  const postTokens = (post.tokens ?? []).map((token) => token.trim().toLowerCase()).filter(Boolean);
  let relatedCalls: { symbol: string; tokenName: string }[] = [];
  if (postTokens.length > 0) {
    try {
      const fs = require("fs");
      const raw = fs.readFileSync("content/calls.json", "utf8");
      const list = JSON.parse(raw) as Array<{ call: { symbol: string; tokenName: string; contractAddress: string } }>;
      const seen = new Set<string>();
      relatedCalls = list
        .filter((record) => {
          const symbol = record.call.symbol.toLowerCase();
          const address = record.call.contractAddress.toLowerCase();
          return postTokens.some((token) => token === symbol || token === address) && !seen.has(symbol) && (seen.add(symbol), true);
        })
        .map((record) => ({ symbol: record.call.symbol, tokenName: record.call.tokenName }));
    } catch {}
  }

  const isResearch = post.category === "research";
  const works = readWorks();
  const shareText = locale === "en" ? post.title : `【${post.title}】`;
  const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(
    `${siteConfig.url}/${locale}/writing/${post.slug}`,
  )}`;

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
    <div className="ui-app">
      <article className="ui-shell">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
        <ReadingProgress />
        <ReadingTracker slug={post.slug} />

        <header className="article-head">
          <nav className="article-crumb" aria-label={t.article.crumbAria}>
            <Link href={`/${locale}/writing`}>{t.shell.nav.writing}</Link> / {t.category[post.category]}
          </nav>
          <h1 className="article-title">{post.title}</h1>
          <div className="article-meta">
            <time dateTime={post.date}>{post.date.replaceAll("-", ".")}</time>
            <span>{t.category[post.category]}</span>
            <span>{t.post.minRead.replace("{n}", String(post.readingTime))}</span>
            {post.updated && <span>{t.post.updated} {post.updated.replaceAll("-", ".")}</span>}
          </div>
          <div className="article-actions">
            <a className="ui-btn ui-btn--sm" href={shareUrl} target="_blank" rel="noopener noreferrer">
              {t.post.shareToX}
            </a>
            <RandomPostButton
              slugs={getAllPosts(locale).map((item) => item.slug)}
              locale={locale}
              excludeSlug={post.slug}
              variant="ghost"
              labels={{ idle: t.articles.random, drawing: t.articles.randomDrawing, aria: t.articles.randomAria }}
            />
            <BookmarkButton slug={post.slug} labels={{ bookmark: t.reading.bookmark, bookmarked: t.reading.bookmarked, unbookmark: t.reading.unbookmark }} />
          </div>
        </header>

        <div className="article-layout" data-toc={post.toc.length > 0 ? "true" : "false"}>
          <ArticleToc
            items={post.toc}
            label={t.post.toc}
            countLabel={t.article.tocCount.replace("{n}", String(post.toc.length))}
          />

          <div className="article-main">
            {post.cover && <img className="article-cover" src={post.cover} alt={post.title} loading="lazy" decoding="async" />}

            {post.excerpt && (
              <aside className="article-takeaway">
                <h2>{t.article.takeaway}</h2>
                <p>{post.excerpt}</p>
              </aside>
            )}

            {relatedCalls.length > 0 && (
              <div className="article-related">
                <span>{t.article.relatedCalls}</span>
                {relatedCalls.map((record) => (
                  <Link key={record.symbol} href={`/${locale}/token/${safeTokenSlug(record.symbol)}`}>
                    {record.tokenName}（{record.symbol}）→
                  </Link>
                ))}
              </div>
            )}

            {isResearch && post.dexScreener && <DexChart url={post.dexScreener} title={post.title} liveLabel={t.post.liveChart} />}

            <div className="ui-prose" dangerouslySetInnerHTML={{ __html: post.html }} />

            <aside className="article-risk">{t.article.risk}</aside>

            <nav className="article-pager" aria-label={t.article.continueReading}>
              {prev ? (
                <Link href={`/${locale}/writing/${prev.slug}`}>
                  <span>{t.post.prev}</span>
                  <strong>{prev.title}</strong>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link href={`/${locale}/writing/${next.slug}`}>
                  <span>{t.post.next}</span>
                  <strong>{next.title}</strong>
                </Link>
              )}
            </nav>

            <section className="article-work">
              <h2>{t.article.relatedWork}</h2>
              <div className="article-work__list">
                {works.map((work) =>
                  work.url ? (
                    <a key={work.id} href={work.url} target="_blank" rel="noopener noreferrer">
                      {workName(work, locale)} ↗
                    </a>
                  ) : (
                    <span key={work.id}>{workName(work, locale)}</span>
                  ),
                )}
                <Link href={`/${locale}/work`}>{t.article.allWork}</Link>
              </div>
            </section>
          </div>
        </div>
      </article>
    </div>
  );
}
