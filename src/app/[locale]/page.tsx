import Link from "next/link";
import Container from "@/components/Container";
import LandscapeScene from "@/components/LandscapeScene";
import ResearchEventRow from "@/components/dashboard/ResearchEventRow";
import Sparkline from "@/components/dashboard/Sparkline";
import { fmtCalledAt, getTr, verdictLabel } from "@/components/dashboard/tr";
import { getAllPosts } from "@/lib/posts";
import { readCallRecordsCached } from "@/lib/calls-store";
import { callThesis, outcomeLessons } from "@/lib/calls-text";
import { latestResearchEvent, sortRecordsByActivity } from "@/lib/research-events";
import { getCoverageStats, getLeaderboard } from "@/lib/radar/queries";
import { siteConfig } from "@/lib/siteConfig";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { safeTokenSlug } from "@/lib/coin-format";

export const revalidate = 300;

export function generateMetadata({ params }: { params: { locale: string } }): import("next").Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "zh" ? "我的 Memecoin 研究日志" : "My Memecoin Research Journal",
    description: locale === "zh"
      ? "CryptoZen 跟踪 Meme 叙事如何传播、资金何时进场，也公开记录哪些判断后来被推翻。"
      : "CryptoZen tracks how memes spread and capital moves, and documents which judgments were later proven wrong.",
    alternates: {
      canonical: `/${locale}`,
      languages: { zh: "/zh", en: "/en", "x-default": "/zh" },
    },
  };
}

export default async function HomePage({ params }: { params: { locale: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const tr = getTr(locale);
  const posts = getAllPosts(locale);
  const records = sortRecordsByActivity(await readCallRecordsCached());
  const latest = records.slice(0, 5);
  const [leaderboard, coverage] = [getLeaderboard(), getCoverageStats()];

  const ranked = leaderboard.map((row, index) => ({ ...row, rank: index + 1 }));
  const comparable = ranked.filter((row) => row.rankDelta24h !== null);
  const radarRows = (comparable.length > 0 ? comparable : ranked)
    .sort((a, b) =>
      comparable.length > 0
        ? (b.rankDelta24h ?? 0) - (a.rankDelta24h ?? 0) || b.heat - a.heat || a.slug.localeCompare(b.slug)
        : b.heat - a.heat || a.slug.localeCompare(b.slug),
    )
    .slice(0, 3);

  const firstId = latest[0]?.call.id;
  const wrongReviews = records.filter((record) =>
    record.outcome?.verdict === "wrong" && !record.call.isHistorical,
  );
  const closedReviews = records.filter((record) => record.outcome && !record.call.isHistorical);
  const review = wrongReviews.find((record) => record.call.id !== firstId) ?? wrongReviews[0] ?? closedReviews[0];

  const relatedSlugs = [...latest, ...(review ? [review] : [])].flatMap((record) => record.call.relatedReports);
  const featuredPosts = [
    ...relatedSlugs.map((slug) => posts.find((post) => post.slug === slug)),
    ...posts,
  ].filter((post, index, array): post is NonNullable<typeof post> =>
    Boolean(post) && array.findIndex((candidate) => candidate?.slug === post?.slug) === index,
  ).slice(0, 2);

  const snapshot = coverage.lastOkIngestAt
    ? new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Shanghai",
      }).format(new Date(coverage.lastOkIngestAt * 1000))
    : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "CryptoZen",
        url: siteConfig.url,
        inLanguage: ["zh-CN", "en"],
        description: locale === "en"
          ? "CryptoZen's personal memecoin research journal, with dated theses, disclosures, updates and post-mortems."
          : "CryptoZen 的个人 Memecoin 研究日志，公开带日期的判断依据、利益披露、更新与复盘。",
        disambiguatingDescription: locale === "en"
          ? "A personal content and research website. It is not an exchange, wallet, token sale, airdrop, or any financial service, and never asks visitors to connect wallets or deposit funds."
          : "个人内容与研究网站，不是交易所、钱包、代币发行、空投或任何金融服务，从不要求访客连接钱包或充值。",
      },
      {
        "@type": "Person",
        name: "CryptoZen",
        alternateName: "@0CryptoZero",
        url: siteConfig.url,
        sameAs: [siteConfig.social.twitter, siteConfig.social.telegram, "https://github.com/cryptozeroyz", siteConfig.social.peekgeolab],
        jobTitle: locale === "en" ? "Independent Developer & Researcher" : "独立开发者与研究员",
        description: locale === "en"
          ? "Independent researcher documenting memecoin narratives, on-chain evidence and research mistakes."
          : "独立研究者，记录 Memecoin 叙事、链上依据与被验证推翻的判断。",
      },
    ],
  };

  return (
    <div className="cz3-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Container>
        <header className="cz-home-hero">
          <div className="cz-home-copy">
            <div className="cz-eyebrow">CryptoZen · @0CryptoZero / {locale === "zh" ? "独立研究" : "Independent research"}</div>
            <h1>{locale === "zh" ? "我的 Memecoin 研究日志" : "My Memecoin Research Journal"}<i>.</i></h1>
            <p>{locale === "zh"
              ? "我跟踪一个梗如何传播、资金何时进场，也记录哪些判断后来被推翻。"
              : "I track how a meme spreads and when capital arrives, and record which judgments are later proven wrong."}</p>
            <div className="cz-home-proof cz-mono">
              <span><b>{records.length}</b>{locale === "zh" ? "条判断" : "calls"}</span>
              <span><b>{records.filter((record) => !record.outcome).length}</b>{locale === "zh" ? "待复盘" : "open"}</span>
              <span><b>{records.filter((record) => record.outcome).length}</b>{locale === "zh" ? "已复盘" : "reviewed"}</span>
            </div>
          </div>
          <LandscapeScene locale={locale} />
        </header>

        <div className="cz-home-grid">
          <section id="watchlist" className="cz-home-recent" aria-labelledby="recent-research-title">
            <div className="cz-section-head">
              <h2 id="recent-research-title">{locale === "zh" ? "研究动态" : "Research log"}<em>{locale === "zh" ? "RESEARCH LOG" : "LATEST ACTIVITY"}</em></h2>
              <Link href={`/${locale}/dashboard`}>{locale === "zh" ? "全部日志" : "All entries"} →</Link>
            </div>
            {latest[0] ? (
              <ResearchEventRow record={latest[0]} locale={locale} defaultExpanded />
            ) : (
              <p className="cz-empty">{locale === "zh" ? "暂无研究记录。" : "No research entries yet."}</p>
            )}
          </section>

          <aside className="cz-home-radar cz-panel" aria-labelledby="home-radar-title">
            <div className="cz-panel-heading">
              <h2 id="home-radar-title">{locale === "zh" ? "叙事雷达" : "Narrative radar"}</h2>
              <span>{comparable.length > 0 ? (locale === "zh" ? "24h 名次提升" : "24h rank gain") : (locale === "zh" ? "当前热度" : "Current heat")}</span>
            </div>
            {radarRows.length > 0 ? (
              <>
                <div className="cz-radar-legend" aria-hidden="true"><span>#</span><span>{locale === "zh" ? "叙事" : "Narrative"}</span><span>{locale === "zh" ? "24h 趋势" : "24h trend"}</span><span>{locale === "zh" ? "热度" : "Heat"}</span></div>
                <ol className="cz-radar-list">
                {radarRows.map((row) => (
                  <li key={row.slug}>
                    <Link href={`/${locale}/radar/narrative/${row.slug}`}>
                      <span className="cz-radar-rank cz-mono">{String(row.rank).padStart(2, "0")}</span>
                      <span className="cz-radar-name">{locale === "zh" ? row.name_zh : row.name_en}<small>{row.tokenCount} {locale === "zh" ? "个有效样本" : "tokens"}</small></span>
                      <span className="cz-radar-trend">
                        {row.spark.length > 1 ? (
                          <Sparkline values={row.spark} label={locale === "zh" ? `${row.name_zh} 近 7 天热度趋势` : `${row.name_en} seven-day heat trend`} />
                        ) : (
                          <span className={`cz-radar-change cz-mono${(row.rankDelta24h ?? 0) > 0 ? " up" : (row.rankDelta24h ?? 0) < 0 ? " down" : ""}`}>
                            {row.rankDelta24h === null ? "—" : `${row.rankDelta24h > 0 ? "↑" : row.rankDelta24h < 0 ? "↓" : "·"} ${Math.abs(row.rankDelta24h)}`}
                          </span>
                        )}
                      </span>
                      <strong className="cz-mono">{row.heat.toFixed(0)}</strong>
                    </Link>
                  </li>
                ))}
                </ol>
              </>
            ) : (
              <p className="cz-empty">{locale === "zh" ? "行情暂不可用，仍可查看原始判断。" : "Market data is unavailable; original research remains readable."}</p>
            )}
            <div className="cz-radar-footer">
              <span>{snapshot ? `${locale === "zh" ? "截至" : "As of"} ${snapshot}` : (locale === "zh" ? "等待下次采集" : "Awaiting collection")}</span>
              <Link href={`/${locale}/radar/methodology`}>{locale === "zh" ? "热度方法" : "Method"} →</Link>
            </div>
          </aside>

          <section className="cz-home-more-events" aria-label={locale === "zh" ? "更多研究动态" : "More research activity"}>
            {latest.slice(1).map((record) => <ResearchEventRow key={record.call.id} record={record} locale={locale} />)}
            {latest.length > 0 && (
              <p className="cz-last-record">{locale === "zh" ? "最后记录" : "Last entry"} · <time dateTime={latestResearchEvent(latest[0]).at}>{fmtCalledAt(latestResearchEvent(latest[0]).at)}</time></p>
            )}
          </section>

          {review?.outcome && (
            <aside className="cz-home-review cz-panel">
              <div className="cz-panel-heading"><h2>{locale === "zh" ? "我看错了什么" : "What I got wrong"}</h2></div>
              <Link className="cz-review-token" href={`/${locale}/token/${safeTokenSlug(review.call.symbol)}#call-${review.call.id}`}>
                {review.call.symbol} · {verdictLabel(review.outcome.verdict, tr)}
              </Link>
              <p className="cz-review-date cz-mono">{fmtCalledAt(review.outcome.closedAt)} · {review.outcome.returnAtClose >= 0 ? "+" : ""}{review.outcome.returnAtClose}%</p>
              <blockquote>“{callThesis(review.call, locale)}”</blockquote>
              <p className="cz-review-lesson">{outcomeLessons(review.outcome, locale)}</p>
              <Link className="cz-review-link" href={`/${locale}/token/${safeTokenSlug(review.call.symbol)}#call-${review.call.id}`}>
                {locale === "zh" ? "查看这次复盘" : "Read the post-mortem"} →
              </Link>
            </aside>
          )}

          <section id="articles" className="cz-home-writing" aria-labelledby="home-writing-title">
            <div className="cz-section-head">
              <h2 id="home-writing-title">{locale === "zh" ? "深度文章" : "In-depth writing"}</h2>
              <Link href={`/${locale}/writing`}>{locale === "zh" ? "全部文章" : "All articles"} →</Link>
            </div>
            <div className="cz-writing-grid">
              {featuredPosts.map((post) => (
                <article key={post.slug}>
                  <span className="cz-mono">{t.category[post.category]} · {post.date}</span>
                  <h3><Link href={`/${locale}/writing/${post.slug}`}>{post.title}</Link></h3>
                  <p>{post.excerpt}</p>
                  <Link href={`/${locale}/writing/${post.slug}`}>{locale === "zh" ? "阅读研究" : "Read research"} →</Link>
                </article>
              ))}
            </div>
          </section>
        </div>

        <nav id="links" className="cz-home-explore" aria-label={locale === "zh" ? "继续探索" : "Explore more"}>
          <span>{locale === "zh" ? "继续探索" : "Explore"}</span>
          <Link href={`/${locale}/news`}>{t.nav.news}</Link>
          <Link href={`/${locale}/resources`}>{t.nav.links}</Link>
          <Link href={`/${locale}/alpha`}>{locale === "zh" ? "好运签" : "Daily Zen"}</Link>
          <Link href={`/${locale}/bookmarks`}>{t.nav.bookmarks}</Link>
        </nav>
      </Container>
    </div>
  );
}
