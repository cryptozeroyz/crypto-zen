import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CallKline from "@/components/dashboard/CallKline";
import CopyCaButton from "@/components/dashboard/CopyCaButton";
import DisclosureBadges from "@/components/dashboard/DisclosureBadges";
import ResearchEventRow from "@/components/dashboard/ResearchEventRow";
import ShareCallButton from "@/components/dashboard/ShareCallButton";
import {
  getTr,
  stanceLabel,
  verdictLabel,
  ntLabel,
  fmtCalledAt,
  disclosureLabelsOf,
  STANCE_BADGE,
  VERDICT_BADGE,
} from "@/components/dashboard/tr";
import { readCallRecordsCached } from "@/lib/calls-store";
import { activityAt } from "@/lib/calls-stats";
import { fetchCoinData } from "@/lib/watchlist";
import { getAllPosts } from "@/lib/posts";
import { formatMcap, formatPrice, safeTokenSlug } from "@/lib/coin-format";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import type { CallRecord } from "@/lib/calls";

export const revalidate = 300;

function recordsFor(slug: string, all: CallRecord[]): CallRecord[] {
  const normalized = slug.toLowerCase();
  return all
    .filter((record) => safeTokenSlug(record.call.symbol) === normalized)
    .sort((a, b) => activityAt(b).localeCompare(activityAt(a)));
}

function normalizedAddress(chain: string, address: string) {
  return chain.toLowerCase() === "solana" ? address : address.toLowerCase();
}

function identityOf(record: CallRecord) {
  return `${record.call.chain.toLowerCase()}:${normalizedAddress(record.call.chain, record.call.contractAddress)}`;
}

export function generateStaticParams() {
  let symbols: string[] = [];
  try {
    const fs = require("fs");
    const raw = fs.readFileSync("content/calls.json", "utf8");
    const list = JSON.parse(raw) as Array<{ call: { symbol: string } }>;
    symbols = [...new Set(list.map((record) => safeTokenSlug(record.call.symbol)))];
  } catch {}
  return locales.flatMap((locale) => symbols.map((slug) => ({ locale, slug })));
}

export function generateMetadata({ params }: { params: { locale: string; slug: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const name = params.slug;
  return {
    title: locale === "en" ? `${name.toUpperCase()} Research, Calls & Post-mortems` : `${name.toUpperCase()} 研究判断与复盘`,
    description: locale === "en"
      ? `All research calls, updates and post-mortems for ${name.toUpperCase()} — logged and verifiable on CryptoZen.`
      : `${name.toUpperCase()} 的全部研究判断、更新与复盘记录，留痕可查。`,
    alternates: {
      canonical: `/${locale}/token/${params.slug}`,
      languages: {
        zh: `/zh/token/${params.slug}`,
        en: `/en/token/${params.slug}`,
        "x-default": `/zh/token/${params.slug}`,
      },
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function TokenPage({
  params,
  searchParams,
}: {
  params: { locale: string; slug: string };
  searchParams: { chain?: string; address?: string };
}) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const tr = getTr(locale);
  const all = await readCallRecordsCached();
  const matches = recordsFor(params.slug, all);
  if (matches.length === 0) notFound();

  const groups = [...matches.reduce((map, record) => {
    const key = identityOf(record);
    map.set(key, [...(map.get(key) ?? []), record]);
    return map;
  }, new Map<string, CallRecord[]>()).entries()].map(([key, records]) => ({ key, records }));
  const requestedIdentity = searchParams.chain && searchParams.address
    ? `${searchParams.chain.toLowerCase()}:${normalizedAddress(searchParams.chain, searchParams.address)}`
    : null;
  const selected = groups.find((group) => group.key === requestedIdentity) ?? groups[0];
  const records = selected.records;
  const latest = records[0];
  const { call } = latest;
  /* 快照（首次记录价 / 记录时市值）一律取最早一条判断：同一币有多次判断时，
     不能标着「首次」却显示最近一条的价格与市值。 */
  const snapshot = [...records].sort(
    (a, b) => a.call.calledAt.localeCompare(b.call.calledAt) || a.call.id.localeCompare(b.call.id)
  )[0].call;
  const data = await fetchCoinData(call.contractAddress, { pairAddress: call.pairAddress }).catch(() => null);

  const addressSet = new Set(records.map((record) => normalizedAddress(record.call.chain, record.call.contractAddress)));
  const allPosts = getAllPosts(locale);
  const addressMatched = allPosts
    .filter((post) => (post.tokens ?? []).some((token) => addressSet.has(normalizedAddress(call.chain, token.trim()))))
    .map((post) => post.slug);
  const relatedSlugs = [...new Set([...records.flatMap((record) => record.call.relatedReports), ...addressMatched])];
  const relatedPosts = relatedSlugs
    .map((slug) => allPosts.find((post) => post.slug === slug))
    .filter((post): post is NonNullable<typeof post> => Boolean(post));

  const currentPrice = latest.outcome ? latest.outcome.priceAtClose : data?.priceUsd;
  /* 涨跌幅一律以「首次记录价」为起点（复盘价或现价 ÷ 首次记录价），不沿用最近一条判断自己的收益率 */
  const performance = currentPrice !== undefined
    ? (currentPrice / snapshot.priceAtCall - 1) * 100
    : null;
  const firstRecorded = snapshot.calledAt;
  const lastActivity = activityAt(latest);

  const marks = records.flatMap((record) => [
    { time: Math.floor(Date.parse(`${record.call.calledAt}+08:00`) / 1000), kind: "call" as const },
    ...record.updates.map((update) => ({
      time: Math.floor(Date.parse(`${update.at}+08:00`) / 1000),
      kind: update.type === "thesis-change"
        ? "thesis" as const
        : update.type === "position-change"
          ? update.positionAction === "add" ? "add" as const : update.positionAction === "exit" ? "exit" as const : "reduce" as const
          : update.type === "closed" ? "outcome" as const : "note" as const,
    })),
    ...(record.outcome ? [{ time: Math.floor(Date.parse(`${record.outcome.closedAt}+08:00`) / 1000), kind: "outcome" as const }] : []),
  ]);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: locale === "en" ? "Home" : "首页", item: `${siteConfig.url}/${locale}` },
      { "@type": "ListItem", position: 2, name: tr.title, item: `${siteConfig.url}/${locale}/dashboard` },
      { "@type": "ListItem", position: 3, name: call.tokenName, item: `${siteConfig.url}/${locale}/token/${params.slug}` },
    ],
  };
  const dexUrl = data?.url ?? `https://dexscreener.com/${call.chain}/${call.contractAddress}`;

  return (
    <div className="ed-shell cz-token-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <Link href={`/${locale}/dashboard`} className="cz-token-back">{tr.back}</Link>

      <header className="cz-token-header">
        <div className="cz-token-title-row">
          {data?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.imageUrl} alt={`${call.tokenName} logo`} className="cz-token-logo" />
          )}
          <div>
            <div className="cz-eyebrow">{locale === "zh" ? "代币研究档案" : "Token research file"}</div>
            <h1>{call.tokenName}</h1>
          </div>
          <ShareCallButton id={call.id} symbol={call.symbol} locale={locale} labels={tr.share} />
        </div>
        <div className="cz-token-identity">
          <span className="cz-mono">{call.symbol}</span>
          <span className="cz-badge">{call.chain}</span>
          {latest.outcome
            ? <span className={`${VERDICT_BADGE[latest.outcome.verdict]} rounded-full border px-2 py-px text-[11px] font-bold`}>{verdictLabel(latest.outcome.verdict, tr)}</span>
            : <span className={`${STANCE_BADGE[call.stance]} rounded-full border px-2 py-px text-[11px] font-semibold`}>{stanceLabel(call.stance, tr)}</span>}
          <Link href={`/${locale}/topics/${call.narrativeType}`} className="cz-badge">{ntLabel(call.narrativeType, tr)}</Link>
        </div>
        <div className="cz-token-contract">
          <code>{call.contractAddress}</code>
          <CopyCaButton address={call.contractAddress} locale={locale} />
        </div>
        <div className="cz-token-header-meta">
          <DisclosureBadges record={latest} labels={disclosureLabelsOf(tr)} historicalLabel={tr.historical} />
          <span>{firstRecorded === lastActivity
            ? `${locale === "zh" ? "首次记录于" : "First recorded at"} ${fmtCalledAt(firstRecorded)}`
            : `${locale === "zh" ? "首次记录" : "First recorded"}: ${fmtCalledAt(firstRecorded)} · ${locale === "zh" ? "最近更新" : "Latest update"}: ${fmtCalledAt(lastActivity)}`}</span>
          {records.length > 1 && (
            <span>{locale === "zh" ? `快照取最早一条判断（共 ${records.length} 条）` : `Snapshot from the earliest of ${records.length} calls`}</span>
          )}
        </div>
      </header>

      {groups.length > 1 && (
        <nav className="cz-contract-candidates" aria-label={locale === "zh" ? "同名合约候选" : "Matching contracts"}>
          <span>{locale === "zh" ? "同名对象，请核对链和合约：" : "Same symbol; verify chain and contract:"}</span>
          {groups.map((group) => {
            const candidate = group.records[0].call;
            const query = new URLSearchParams({ chain: candidate.chain, address: candidate.contractAddress });
            return <Link key={group.key} className={group.key === selected.key ? "active" : ""} href={`/${locale}/token/${params.slug}?${query}`}>{candidate.chain} · …{candidate.contractAddress.slice(-6)}</Link>;
          })}
        </nav>
      )}

      <section className="cz-token-market" aria-label={locale === "zh" ? "行情快照" : "Market snapshot"}>
        <div><span>{locale === "zh" ? "最新价" : "Latest price"}</span><strong className="cz-mono">{currentPrice !== undefined ? formatPrice(currentPrice) : "—"}</strong></div>
        <div><span>{tr.atCall}</span><strong className="cz-mono">{formatPrice(snapshot.priceAtCall)}</strong></div>
        <div><span>{locale === "zh" ? "记录时市值" : "Market cap at first entry"}</span><strong className="cz-mono">{formatMcap(snapshot.mcapAtCall)}</strong></div>
        <div><span>{tr.performance}</span><strong className={`cz-mono${performance !== null ? performance >= 0 ? " positive" : " negative" : ""}`}>{performance === null ? "—" : `${performance >= 0 ? "+" : ""}${performance.toFixed(1)}%`}</strong></div>
      </section>

      {data?.pairAddress && data.chainId ? (
        <div className="cz-token-chart">
          <CallKline chain={data.chainId} pair={data.pairAddress} marks={marks} endAt={latest.outcome ? Math.floor(Date.parse(`${latest.outcome.closedAt}+08:00`) / 1000) : undefined} locale={locale} />
        </div>
      ) : (
        <p className="cz-chart-unavailable">{locale === "zh" ? "行情暂不可用，仍可查看原始判断。" : "Market data is unavailable; the original thesis remains readable."}</p>
      )}

      <div className="cz-token-layout">
        <section className="cz-token-records">
          <div className="cz-section-head">
            <h2>{locale === "zh" ? "研究时间线" : "Research timeline"}</h2>
            <span className="cz-mono">{records.length} {locale === "zh" ? "条初始记录" : records.length === 1 ? "entry" : "entries"}</span>
          </div>
          {records.map((record, index) => <ResearchEventRow key={record.call.id} record={record} locale={locale} defaultExpanded={index === 0} />)}
        </section>

        <aside className="cz-token-aside">
          <section className="cz-panel">
            <h2>{tr.disclosure}</h2>
            <DisclosureBadges record={latest} labels={disclosureLabelsOf(tr)} historicalLabel={tr.historical} />
            <p>{locale === "zh" ? "以下为记录当时的持仓与利益关系，当前情况可能已变化。" : "Position and interests as recorded at the time; the current situation may have changed."}</p>
            {call.disclosure.entryPrice && <p>{tr.entryPrice}: <strong className="cz-mono">{formatPrice(call.disclosure.entryPrice)}</strong></p>}
          </section>
          {relatedPosts.length > 0 && (
            <section className="cz-panel">
              <h2>{tr.related}</h2>
              <ul>{relatedPosts.map((post) => <li key={post.slug}><Link href={`/${locale}/writing/${post.slug}`}>{post.title}</Link></li>)}</ul>
            </section>
          )}
          <a href={dexUrl} target="_blank" rel="noopener noreferrer" className="cz-dex-link">DexScreener ↗</a>
        </aside>
      </div>
      <p className="cz-token-disclaimer">{tr.disclaimer}</p>
    </div>
  );
}
