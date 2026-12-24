import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import WorkCard from "@/components/works/WorkCard";
import { getTr, stanceLabel, verdictLabel } from "@/components/dashboard/tr";
import { getAllPosts } from "@/lib/posts";
import { readCallRecordsCached } from "@/lib/calls-store";
import { sortRecordsByActivity } from "@/lib/research-events";
import { getLeaderboard } from "@/lib/radar/queries";
import { readWorks } from "@/lib/works";
import { siteConfig } from "@/lib/siteConfig";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { safeTokenSlug } from "@/lib/coin-format";

/** 首页：定位 → 作品 → 文章 → 投研摘要。60 秒增量再生，不再每次请求都重算 */
export const revalidate = 60;

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "zh"
      ? "CryptoZen｜独立开发者与研究员：产品、写作与投研日志"
      : "CryptoZen — Independent developer & researcher: products, writing and a public research journal",
    description: locale === "zh"
      ? "CryptoZen（@0CryptoZero）做 AI 搜索与叙事数据工具，也把每一次判断、补充与复盘公开留档。"
      : "CryptoZen (@0CryptoZero) builds AI-search and narrative data tools, and keeps every thesis, update and post-mortem on the public record.",
    alternates: {
      canonical: `/${locale}`,
      languages: { zh: "/zh", en: "/en", "x-default": "/zh" },
    },
  };
}

export default async function HomePage({ params }: { params: { locale: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const L = t.landing;
  const tr = getTr(locale);
  const posts = getAllPosts(locale);
  const works = readWorks();
  const records = sortRecordsByActivity(await readCallRecordsCached());
  const latest = records.slice(0, 3);
  const lead = getLeaderboard()[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "CryptoZen",
        url: siteConfig.url,
        inLanguage: ["zh-CN", "en"],
        description: locale === "en"
          ? "CryptoZen's personal site: products built, essays, and a research journal with dated theses, disclosures, updates and post-mortems."
          : "CryptoZen 的个人站点：做过的产品、文章，以及带日期的判断依据、利益披露、更新与复盘。",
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
          ? "Independent developer and researcher building AI-search and narrative data tools, documenting memecoin narratives, on-chain evidence and research mistakes."
          : "独立开发者与研究员，做 AI 搜索与叙事数据工具，记录 Memecoin 叙事、链上依据与被验证推翻的判断。",
      },
    ],
  };

  return (
    <div className="ui-app">
      <div className="ui-shell">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

        <section className="home-hero">
          <div className="home-hero__eyebrow">{L.eyebrow}</div>
          <h1>{L.title}</h1>
          <p>{L.lead}</p>
          <div className="home-hero__cta">
            <ButtonLink href={`/${locale}/work`} variant="primary">{L.primaryCta}</ButtonLink>
            <ButtonLink href={`/${locale}/dashboard`}>{L.secondaryCta}</ButtonLink>
          </div>
          <div className="home-hero__links">
            <a href={siteConfig.social.twitter} target="_blank" rel="noopener noreferrer">X ({siteConfig.social.twitterHandle}) ↗</a>
            <a href={siteConfig.social.telegram} target="_blank" rel="noopener noreferrer">Telegram ↗</a>
            <Link href={`/${locale}/about`}>{t.nav.about}</Link>
          </div>
        </section>

        <section className="home-section" aria-labelledby="works-title">
          <div className="home-section__head">
            <h2 id="works-title">{L.works}</h2>
            <Link href={`/${locale}/work`}>{L.allWorks}</Link>
          </div>
          <div className="work-grid">
            {works.map((work) => (
              <WorkCard key={work.id} work={work} locale={locale} labels={{ status: t.works.status, visit: t.works.visit }} />
            ))}
          </div>
        </section>

        <section className="home-section" aria-labelledby="posts-title">
          <div className="home-section__head">
            <h2 id="posts-title">{L.posts}</h2>
            <Link href={`/${locale}/writing`}>{L.allPosts}</Link>
          </div>
          {posts.slice(0, 4).map((post) => (
            <Link className="post-row" key={post.slug} href={`/${locale}/writing/${post.slug}`}>
              <time dateTime={post.date}>{post.date.replaceAll("-", ".")}</time>
              <strong>{post.title}</strong>
              <span>{L.readMinutes.replace("{n}", String(post.readingTime))}</span>
            </Link>
          ))}
        </section>

        <section className="home-section" aria-labelledby="journal-title">
          <div className="home-section__head">
            <h2 id="journal-title">{L.journalTitle}</h2>
          </div>
          <div className="journal-strip">
            <div className="journal-strip__main">
              <div className="journal-strip__title">{L.journalTitle}</div>
              <div className="journal-strip__meta">{L.journalMeta.replace("{n}", String(records.length))}</div>
              <div className="journal-strip__items">
                {latest.map((record) => {
                  const { call } = record;
                  const label = record.outcome ? verdictLabel(record.outcome.verdict, tr) : stanceLabel(call.stance, tr);
                  return (
                    <Link key={call.id} href={`/${locale}/token/${safeTokenSlug(call.symbol)}#call-${call.id}`}>
                      {call.symbol} · {label}
                    </Link>
                  );
                })}
              </div>
              {lead && (
                <div className="journal-strip__signal">
                  {L.radarSignal
                    .replace("{name}", locale === "zh" ? lead.name_zh : lead.name_en)
                    .replace("{heat}", lead.heat.toFixed(0))
                    .replace("{delta}", lead.heatDelta24h === null || lead.heatDelta24h === undefined
                      ? "—"
                      : `${lead.heatDelta24h >= 0 ? "+" : ""}${lead.heatDelta24h.toFixed(1)}`)}
                  {" · "}
                  <Link href={`/${locale}/radar`}>{L.radarLink}</Link>
                </div>
              )}
            </div>
            <ButtonLink href={`/${locale}/dashboard`} size="sm">{L.openJournal}</ButtonLink>
          </div>
        </section>
      </div>
    </div>
  );
}
