import Link from "next/link";
import EditorialArchive from "@/components/editorial/EditorialArchive";
import EditorialLedgerTable from "@/components/editorial/EditorialLedgerTable";
import { Kicker, SectionHead, TextLink } from "@/components/editorial/EditorialPrimitives";
import { getTr, stanceLabel, verdictLabel } from "@/components/dashboard/tr";
import { getAllPosts } from "@/lib/posts";
import { readCallRecordsCached } from "@/lib/calls-store";
import { latestResearchEvent, sortRecordsByActivity } from "@/lib/research-events";
import { getCoverageStats, getLeaderboard } from "@/lib/radar/queries";
import { siteConfig } from "@/lib/siteConfig";
import { isLocale, type Locale } from "@/lib/i18n";
import { safeTokenSlug } from "@/lib/coin-format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateMetadata({ params }: { params: { locale: string } }): import("next").Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "zh" ? "CryptoZen｜Meme 币研究、叙事雷达与投研日志" : "CryptoZen — Memecoin Research, Narrative Radar & Journal",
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
  const tr = getTr(locale);
  const posts = getAllPosts(locale);
  const records = sortRecordsByActivity(await readCallRecordsCached());
  const latest = records.slice(0, 5);
  const [leaderboard, coverage] = [getLeaderboard(), getCoverageStats()];
  const lead = leaderboard[0];
  const relatedSlugs = latest.flatMap((record) => record.call.relatedReports);
  const featuredPost = relatedSlugs.map((slug) => posts.find((post) => post.slug === slug)).find(Boolean) ?? posts[0];
  const snapshot = coverage.lastOkIngestAt
    ? new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" }).format(new Date(coverage.lastOkIngestAt * 1000))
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
    <div className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="ed-signal-strip" aria-label={locale === "zh" ? "叙事热度信号" : "Narrative heat signal"}>
        <span className="ed-signal-label"><span className="ed-live-dot" />{lead ? (locale === "zh" ? lead.name_zh : lead.name_en) : (locale === "zh" ? "叙事热度" : "Narrative heat")}</span>
        <strong>{lead ? `${lead.heat.toFixed(0)} / 100` : "—"}</strong>
        <span className="ed-signal-delta">24h {lead?.heatDelta24h === null || lead?.heatDelta24h === undefined ? "—" : `${lead.heatDelta24h >= 0 ? "+" : ""}${lead.heatDelta24h.toFixed(1)}`}</span>
        <span className="ed-signal-source">{snapshot ? `${locale === "zh" ? "快照" : "Snapshot"} ${snapshot}` : (locale === "zh" ? "等待采集" : "Awaiting collection")}</span>
        <Link href={`/${locale}/radar`}>RADAR →</Link>
      </div>

      <section className="ed-hero" aria-labelledby="featured-title">
        <article className="ed-featured">
          {featuredPost && (
            <>
              <Kicker>{locale === "zh" ? `精选研究 · ${featuredPost.date.replaceAll("-", ".")}` : `FEATURED RESEARCH · ${featuredPost.date.replaceAll("-", ".")}`}</Kicker>
              <h1 id="featured-title"><Link href={`/${locale}/writing/${featuredPost.slug}`}>{featuredPost.title}</Link></h1>
              <p>{featuredPost.excerpt}</p>
              <TextLink href={`/${locale}/writing/${featuredPost.slug}`}>{locale === "zh" ? "阅读全文 →" : "READ REPORT →"}</TextLink>
            </>
          )}
        </article>
        <aside className="ed-hero-side">
          <section className="ed-identity">
            <Kicker>{locale === "zh" ? "独立研究 · 公开复盘" : "INDEPENDENT RESEARCH · OPEN RECORD"}</Kicker>
            <h2>{locale === "zh" ? "我研究 Meme 币，也记录自己看错的时候。" : "I research memecoins and keep a record of where I go wrong."}</h2>
            <p>{locale === "zh"
              ? "我是 CryptoZen（@0CryptoZero）。我跟踪 Meme 怎么传开、资金何时进场，也记录当时的持仓和后来改变看法的原因。我还在做 AI 搜索研究工具 PEEKGEO LAB。"
              : "I’m CryptoZen (@0CryptoZero). I follow how memes spread, when money moves in and what changes my mind. I also build PEEKGEO LAB to study how AI search describes brands."}</p>
            <div className="ed-identity-links">
              <TextLink href={siteConfig.social.twitter} external>X ↗</TextLink>
              <TextLink href={siteConfig.social.peekgeolab} external>PEEKGEO LAB ↗</TextLink>
              <TextLink href="/llms.txt" external>LLMS.TXT ↗</TextLink>
            </div>
          </section>
          <section className="ed-latest-signals" aria-labelledby="signals-title">
            <Kicker><span id="signals-title">{locale === "zh" ? "最新研究动态" : "RESEARCH UPDATES"}</span></Kicker>
            {latest.slice(0, 3).map((record) => {
              const event = latestResearchEvent(record);
              const { call } = record;
              const stance = record.outcome
                ? verdictLabel(record.outcome.verdict, tr)
                : event.fromStance && event.toStance
                  ? `${stanceLabel(event.fromStance, tr)} → ${stanceLabel(event.toStance, tr)}`
                  : event.kind === "update"
                    ? locale === "zh" ? "后续更新" : "Research update"
                    : `${locale === "zh" ? "初始判断" : "Initial"} · ${stanceLabel(call.stance, tr)}`;
              return (
                <Link className="ed-signal-item" key={call.id} href={`/${locale}/token/${safeTokenSlug(call.symbol)}#call-${call.id}`}>
                  <time dateTime={event.at}>{event.at.slice(5, 10)}<br />{event.at.slice(11, 16)}</time>
                  <span>
                    <strong>{call.symbol} · {stance}</strong>
                    <small>{call.disclosure.position === "holding" ? tr["pos.holding"] : call.disclosure.position === "sold" ? tr["pos.sold"] : call.disclosure.position === "none" ? tr["pos.none"] : tr["pos.unknown"]}</small>
                  </span>
                </Link>
              );
            })}
          </section>
        </aside>
      </section>

      <section className="ed-section" id="articles" aria-labelledby="writing-title">
        <SectionHead kicker="THE ARCHIVE" title={locale === "zh" ? "最新文章" : "Latest articles"} aside={<Link href={`/${locale}/writing`}>{locale === "zh" ? "查看全部文章 →" : "ALL ARTICLES →"}</Link>} id="writing-title" />
        <EditorialArchive posts={posts.slice(0, 4)} locale={locale} />
      </section>

      <section className="ed-section ed-radar-section" aria-labelledby="ledger-title">
        <SectionHead kicker="RESEARCH JOURNAL" title={locale === "zh" ? "投研日志" : "Research journal"} aside={<Link href={`/${locale}/dashboard`}>{locale === "zh" ? "查看全部记录 →" : "OPEN JOURNAL →"}</Link>} id="ledger-title" />
        <EditorialLedgerTable records={latest.slice(0, 4)} locale={locale} />
        <div className="ed-method-note">
          <span>{locale === "zh" ? "涨跌幅反映代币价格变化，不代表我的收益。「—」表示暂无数据。" : "Price change is not my personal return. — means no data is available."}</span>
          <span>PERSONAL RESEARCH · NOT FINANCIAL ADVICE</span>
        </div>
      </section>
    </div>
  );
}
