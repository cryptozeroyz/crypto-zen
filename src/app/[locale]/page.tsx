/**
 * [locale]/page.tsx —— 首页（sabanna 手绘风单页）
 * 打字机 Hero → 方程式跑马灯 → 01/Track Record（calls 数据源） → 02/Writing 文章
 * → 03/Resources 推荐 → 理念区。
 */

import Link from "next/link";
import Image from "next/image";
import Container from "@/components/Container";
import NewsMarquee from "@/components/NewsMarquee";
import HomeTrackRecord from "@/components/dashboard/HomeTrackRecord";
import ArticlesSection from "@/components/ArticlesSection";
import { getAllPosts } from "@/lib/posts";
import { readCallRecords } from "@/lib/calls-store";
import { activityAt } from "@/lib/calls-stats";
import { fetchCoinData } from "@/lib/watchlist";
import { fetchEqnNews } from "@/lib/eqn";
import { HERO_LOGOS } from "@/lib/coin-images";
import { siteConfig } from "@/lib/siteConfig";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { getLeaderboard } from "@/lib/radar/queries";

export const revalidate = 300;

/** 首页 SEO：canonical + 中英 hreflang 互指 */
export function generateMetadata({
  params,
}: {
  params: { locale: string };
}): import("next").Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    alternates: {
      canonical: `/${locale}`,
      languages: { zh: "/zh", en: "/en", "x-default": "/zh" },
    },
  };
}

export default async function HomePage({
  params,
}: {
  params: { locale: string };
}) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);

  const posts = getAllPosts(locale);
  const [callRecords, news] = await Promise.all([
    readCallRecords(),
    fetchEqnNews(3),
  ]);

  /* Track Record：最近最活跃的 5 条判断（更新会顶上来），并预取现价 */
  const latestCalls = [...callRecords]
    .sort((a, b) => activityAt(b).localeCompare(activityAt(a)))
    .slice(0, 5);
  const currentMap: Record<
    string,
    { priceUsd?: number; mcap?: number; imageUrl?: string }
  > = {};
  await Promise.all(
    latestCalls.map(async (r) => {
      if (r.outcome) return; // 已复盘的不需要现价
      const d = await fetchCoinData(r.call.contractAddress, {
        pairAddress: r.call.pairAddress,
      }).catch(() => null);
      if (d) {
        currentMap[r.call.contractAddress] = {
          priceUsd: d.priceUsd || undefined,
          mcap: d.marketCap ?? d.fdv,
          imageUrl: d.imageUrl,
        };
      }
    })
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "CryptoZen",
        url: siteConfig.url,
        inLanguage: ["zh-CN", "en"],
        description:
          locale === "en"
            ? "Personal website of an independent developer. Research notes on Web3, on-chain analysis, and AI search visibility (GEO). Not a crypto investment platform."
            : "独立开发者的个人网站。研究笔记覆盖 Web3、链上分析与 AI 搜索可见度（GEO）。本站不是加密投资平台。",
        disambiguatingDescription:
          locale === "en"
            ? "A personal content and research website. It is not an exchange, wallet, token sale, airdrop, or any financial service, and never asks visitors to connect wallets or deposit funds."
            : "个人内容与研究网站，不是交易所、钱包、代币发行、空投或任何金融服务，从不要求访客连接钱包或充值。",
      },
      {
        "@type": "Person",
        name: "CryptoZen",
        url: siteConfig.url,
        sameAs: [
          siteConfig.social.twitter,
          siteConfig.social.telegram,
          "https://github.com/cryptozeroyz",
          "https://peekgeolab.com/",
        ],
        jobTitle:
          locale === "en"
            ? "Independent Developer & Researcher"
            : "独立开发者与研究员",
        description:
          locale === "en"
            ? "Independent developer researching Web3 and AI search visibility (GEO)."
            : "独立开发者，研究方向包括 Web3 与 AI 搜索可见度（GEO）。",
      },
    ],
  };

  /* CZ2.0 首页：MemeRadar 精选（构建机无库时为空数组，VPS 再生时填充） */
  const radarRows = getLeaderboard().slice(0, 5);

  return (
    <div className="home-paper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* ============ Hero（CZ2.0 原型：品牌宣言 + Open Record 蓝块） ============ */}
      <Container>
        <div className="grid gap-8 border-b border-line py-10 sm:py-14 lg:grid-cols-[1.5fr_1fr] lg:gap-12">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-brand">
              Independent Crypto Research &amp; Intelligence
            </p>
            <h1 className="mt-4 font-display text-[clamp(34px,5vw,60px)] font-bold leading-[1.08] tracking-[-0.03em] text-heading">
              Stay curious.<br />Stay skeptical.
            </h1>
            <p className="mt-5 max-w-[560px] text-[16px] leading-relaxed text-muted">
              {locale === "zh"
                ? "独立思考，持续研究，公开记录。一个人的加密研究与市场情报工作台。"
                : "Independent thinking, continuous research and an open record. A personal crypto research and intelligence workspace."}
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link
                href={`/${locale}/dashboard`}
                className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                {locale === "zh" ? "探索研究" : "Explore research"} →
              </Link>
              <Link
                href={`/${locale}/about`}
                className="rounded-md border border-line bg-card px-5 py-2.5 text-sm font-medium text-heading transition-colors hover:border-brand"
              >
                {locale === "zh" ? "关于 CryptoZen" : "About CryptoZen"}
              </Link>
            </div>
          </div>
          <div className="flex min-h-[200px] flex-col justify-between rounded-md bg-brand p-7 text-white">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-white/70">
              The Open Record / 01
            </p>
            <p className="mt-6 text-[22px] font-bold leading-snug">
              {locale === "zh"
                ? "每一次判断、更新与复盘，都有迹可循。"
                : "Every call, update and post-mortem is on the record."}
            </p>
            <p className="mt-4 text-[13px] text-white/70">
              {locale === "zh" ? "研究的可问责性 · Track Record 全公开" : "Research with accountability."}
            </p>
          </div>
        </div>
      </Container>

      {/* 快讯跑马灯（点击进入 /news） */}
      <Container>
        <NewsMarquee items={news} href={`/${locale}/news`} />
      </Container>

      {/* ============ Track Record（最近 2 条判断 + 看板入口，完整看板见 /dashboard） ============ */}
      {latestCalls.length > 0 && (
        <section id="watchlist" className="scroll-mt-24">
          <Container className="py-7 sm:py-8">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[22px] font-bold tracking-tight text-heading">
                <span className="mr-2 font-mono text-[13px] font-bold text-brand">01 /</span>
                {locale === "zh" ? "公开研究记录" : "Research track record"}
              </h2>
              <Link href={`/${locale}/dashboard`} className="text-[13px] text-brand hover:underline">
                {locale === "zh" ? "查看全部" : "View all"} →
              </Link>
            </div>
            <div className="mt-5">
              <HomeTrackRecord
                records={latestCalls}
                locale={locale}
                currentMap={currentMap}
                viewAllHref={`/${locale}/dashboard`}
                boardTitle={t.dashboard.title}
              />
            </div>
          </Container>
        </section>
      )}


      {/* ============ 02 / MemeRadar 精选 ============ */}
      {radarRows.length > 0 && (
        <section id="radar" className="scroll-mt-24">
          <Container className="py-7 sm:py-8">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[22px] font-bold tracking-tight text-heading">
                <span className="mr-2 font-mono text-[13px] font-bold text-brand">02 /</span>
                MemeRadar
              </h2>
              <Link href={`/${locale}/radar`} className="text-[13px] text-brand hover:underline">
                {locale === "zh" ? "进入叙事雷达" : "Open radar"} →
              </Link>
            </div>
            <div className="mt-5 overflow-x-auto rounded-md border border-line bg-card">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[12px] text-muted">
                    <th className="px-4 py-3 font-medium">{locale === "zh" ? "叙事" : "Narrative"}</th>
                    <th className="px-4 py-3 text-right font-medium">{locale === "zh" ? "热度" : "Heat"}</th>
                    <th className="px-4 py-3 text-right font-medium">24h</th>
                    <th className="px-4 py-3 text-right font-medium">{locale === "zh" ? "阶段" : "Stage"}</th>
                  </tr>
                </thead>
                <tbody>
                  {radarRows.map((row) => (
                    <tr key={row.slug} className="border-b border-line/60 last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <Link href={`/${locale}/radar/narrative/${row.slug}`} className="font-semibold text-heading hover:text-brand">
                          {locale === "zh" ? row.name_zh : row.name_en}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-heading">{row.heat.toFixed(1)}</td>
                      <td className={`px-4 py-3 text-right font-mono tabular-nums ${(row.heatDelta24h ?? 0) >= 0 ? "text-up-text" : "text-down"}`}>
                        {row.heatDelta24h === null ? "—" : `${row.heatDelta24h >= 0 ? "+" : ""}${row.heatDelta24h.toFixed(1)}`}
                      </td>
                      <td className="px-4 py-3 text-right text-muted">{t.radar.lifecycle[row.lifecycle]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Container>
        </section>
      )}

      {/* ============ 03 / 最新研究 ============ */}
      <section id="articles" className="scroll-mt-24">
        <Container className="py-7 sm:py-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[22px] font-bold tracking-tight text-heading">
              <span className="mr-2 font-mono text-[13px] font-bold text-brand">03 /</span>
              {locale === "zh" ? "最新研究" : "Latest research"}
            </h2>
            <Link href={`/${locale}/writing`} className="text-[13px] text-brand hover:underline">
              {locale === "zh" ? "全部文章" : "All writing"} →
            </Link>
          </div>
          <div className="mt-5">
            <ArticlesSection posts={posts.slice(0, 2)} locale={locale} t={t} />
          </div>
        </Container>
      </section>

      {/* ============ 04 / 更多入口（资源 / 每日一签） ============ */}
      <section id="links" className="scroll-mt-24">
        <Container className="py-7 pb-14 sm:py-8">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Link
              href={`/${locale}/resources`}
              className="group rounded-md border border-line bg-card p-5 transition-colors hover:border-brand"
            >
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-brand">Resources</p>
              <h2 className="mt-2 font-display text-[20px] font-bold text-heading">
                {locale === "zh" ? "研究资源" : "Research resources"}
              </h2>
              <p className="mt-1 text-[13px] text-muted">
                {locale === "zh" ? "读过的书、用过的工具、踩过的坑。" : "Books, tools and hard-earned lessons."}
              </p>
              <span className="mt-3 inline-block text-[13px] text-brand transition-transform group-hover:translate-x-0.5">
                {locale === "zh" ? "查看全部" : "View all"} →
              </span>
            </Link>
            <Link
              href={`/${locale}/alpha`}
              className="group rounded-md border border-line bg-card p-5 transition-colors hover:border-brand"
            >
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-brand">Daily Zen</p>
              <h2 className="mt-2 font-display text-[20px] font-bold text-heading">
                {locale === "zh" ? "每日一签" : "Daily Zen"}
              </h2>
              <p className="mt-1 text-[13px] text-muted">
                {locale === "zh" ? "市场之外，保持平静。" : "Find calm beyond the market."}
              </p>
              <span className="mt-3 inline-block text-[13px] text-brand transition-transform group-hover:translate-x-0.5">
                {locale === "zh" ? "抽一签" : "Draw one"} →
              </span>
            </Link>
          </div>
        </Container>
      </section>

      {/* ============ 关于我 ============ */}

      <section className="border-t border-line"><div className="mx-auto max-w-[860px] px-6 py-14 text-center"><p className="font-display text-[clamp(22px,3.5vw,32px)] font-bold tracking-tight text-heading">Stay curious. Stay skeptical.</p><p className="mt-3 text-[12px] tracking-[0.1em] text-muted">保持好奇 · 保持怀疑 · An Operator. A Trader. An Observer.</p></div></section>
    </div>
  );
}
