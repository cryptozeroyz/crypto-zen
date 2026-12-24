import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts, getPostBySlug, getAdjacentPosts } from "@/lib/posts";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { safeTokenSlug } from "@/lib/coin-format";
import DexChart from "@/components/DexChart";
import Toc from "@/components/Toc";
import RandomPostButton from "@/components/RandomPostButton";
import ReadingTracker from "@/components/ReadingTracker";
import ReadingProgress from "@/components/shell/ReadingProgress";
import BookmarkButton from "@/components/BookmarkButton";
import { Kicker } from "@/components/editorial/EditorialPrimitives";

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

  if (!post) {
    return (
      <div className="ed-shell ed-page-intro">
        <h1 className="ed-page-title">{t.post.notTranslatedTitle}</h1>
        <p className="ed-page-lead">{t.post.notTranslatedBody}</p>
        <Link className="ed-text-link" href={`/zh/writing/${params.slug}`}>{t.post.readZhVersion}</Link>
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
    <article className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <ReadingProgress />
      <ReadingTracker slug={post.slug} />
      <header className="ed-article-head">
        <div className="ed-breadcrumb"><Link href={`/${locale}/writing`}>{locale === "zh" ? "文章" : "WRITING"}</Link> / {t.category[post.category]}</div>
        <Kicker>{t.category[post.category]} · {post.date.replaceAll("-", ".")} · {t.post.minRead.replace("{n}", String(post.readingTime))}</Kicker>
        <h1>{post.title}</h1>
        <div className="ed-article-actions">
          <Link className="ed-text-link" href={`/${locale}/#articles`}>{t.post.back}</Link>
          <a className="ed-text-link" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(locale === "en" ? post.title : `【${post.title}】`)}&url=${encodeURIComponent(`${siteConfig.url}/${locale}/writing/${post.slug}`)}`} target="_blank" rel="noopener noreferrer">{t.post.shareToX}</a>
          <RandomPostButton slugs={getAllPosts(locale).map((item) => item.slug)} locale={locale} excludeSlug={post.slug} variant="ghost" labels={{ idle: t.articles.random, drawing: t.articles.randomDrawing, aria: t.articles.randomAria }} />
          <BookmarkButton slug={post.slug} labels={{ bookmark: t.reading.bookmark, bookmarked: t.reading.bookmarked, unbookmark: t.reading.unbookmark }} />
        </div>
      </header>

      {post.excerpt && (
        <aside className="ed-takeaways">
          <h2>{locale === "en" ? "Key takeaways" : "内容提要"}</h2>
          <p>{post.excerpt}</p>
        </aside>
      )}

      <div className="ed-article-layout">
        <Toc items={post.toc} label={t.post.toc} className="ed-toc" />
        <div>
          {relatedCalls.length > 0 && (
            <div className="ed-article-related">
              <span>{locale === "en" ? "Related research entries:" : "查看相关投研记录"}</span>
              {relatedCalls.map((record) => (
                <Link key={record.symbol} href={`/${locale}/token/${safeTokenSlug(record.symbol)}`}>{record.tokenName}（{record.symbol}）→</Link>
              ))}
            </div>
          )}
          {isResearch && post.dexScreener && <DexChart url={post.dexScreener} title={post.title} liveLabel={t.post.liveChart} />}
          <div className="ed-article-body" dangerouslySetInnerHTML={{ __html: post.html }} />
          <aside className="ed-risk">{locale === "zh"
            ? "本文记录我在写作时的判断。加密资产价格波动剧烈，可能归零。请自行核实资料，独立决策。"
            : "This article records my view at the time of writing. Crypto assets can go to zero. Verify independently and make your own decisions."}</aside>
          <nav aria-label="prev/next" className="ed-article-related">
            {prev ? <Link href={`/${locale}/writing/${prev.slug}`}>{t.post.prev} {prev.title}</Link> : <span />}
            {next && <Link href={`/${locale}/writing/${next.slug}`}>{t.post.next} {next.title}</Link>}
          </nav>
        </div>
      </div>
    </article>
  );
}
