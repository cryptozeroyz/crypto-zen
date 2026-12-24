import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kicker, SectionHead, TextLink } from "@/components/editorial/EditorialPrimitives";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const desc = locale === "zh"
    ? "CryptoZen：一个建设过产品、参与过市场，也持续观察 Crypto 世界的人。Stay curious. Stay skeptical."
    : "CryptoZen: an operator, a trader, an observer of the crypto world. Stay curious. Stay skeptical.";
  return {
    title: locale === "zh" ? "关于 CryptoZen｜研究方法与利益披露" : "About CryptoZen — Research Method & Disclosure",
    description: desc,
    alternates: { canonical: `/${locale}/about`, languages: { zh: "/zh/about", en: "/en/about", "x-default": "/zh/about" } },
  };
}

export default function AboutPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const principles = locale === "zh" ? [
    ["01 / EVIDENCE", "先记下当时知道的事", "写清依据，也写下还没弄明白的地方。"],
    ["02 / FALSIFY", "什么会让我改变看法？", "提前写下要观察什么、等多久、什么结果会推翻判断。"],
    ["03 / DISCLOSE", "说明利益关系", "持仓、赞助和返佣分开列明。每次披露只代表记录当时的情况。"],
  ] : [
    ["01 / EVIDENCE", "Record what I knew", "Write down the evidence and the questions still unanswered."],
    ["02 / FALSIFY", "What would change my mind?", "Define what to watch, how long to wait and which result would disprove the thesis."],
    ["03 / DISCLOSE", "Disclose conflicts", "Holdings, sponsorship and referrals are separate. Each disclosure describes the record at that time."],
  ];
  return (
    <div className="ed-shell">
      <div className="ed-about-grid">
        <article className="ed-about-main">
          <Kicker>CRYPTO × ZEN · INDEPENDENT RESEARCH</Kicker>
          <h1>{locale === "zh" ? "保持好奇，也给自己留下认错的证据。" : "Stay curious. Keep the evidence that could prove you wrong."}</h1>
          <p>{locale === "zh"
            ? "你好，我是 CryptoZen（@0CryptoZero）。我在加密行业做过运营，也做过交易。研究 Meme 币时，我最想弄明白三个问题。一个梗怎么传开？资金什么时候跟进？等大家不聊了，还剩下什么？"
            : "Hi, I’m CryptoZen (@0CryptoZero). I’ve worked in growth and traded crypto. When I research memecoins, I keep asking three things. How does a meme spread? When does money follow? And what remains after everyone stops talking?"}</p>
          <p>{locale === "zh"
            ? "我参与过钱包、稳定币、公链生态、去中心化身份（DID）、NFT 和 Meme 币交易平台的建设，做过增长、社区和商业化。做运营让我习惯问，谁会留下来？做交易让我多问一句，价格里已经算进了多少期待？"
            : "I’ve helped build wallets, stablecoins, layer-1 ecosystems, decentralized identity (DID), NFTs and memecoin trading platforms. Working in growth taught me to ask who sticks around. Trading taught me to ask how much optimism the price already reflects."}</p>
          <p>{locale === "zh"
            ? "我把当时的判断留在原处，后来改了主意，就往下写。复盘时，我会分开看三件事。项目做到了什么？价格怎么走？我自己的交易做得怎么样？"
            : "I leave my original view in place and add updates when I change my mind. When I review a project, I look at what shipped, how the price moved and how my own trades turned out."}</p>
          <p>{locale === "zh"
            ? "我还在做两个工具。MemeRadar 帮我看哪些叙事正在升温。PEEKGEO LAB 帮我查一个品牌在 AI 回答里有没有被提到、介绍得准不准、引用了哪些资料。"
            : "I build two tools. MemeRadar tracks which crypto narratives are gaining traction. PEEKGEO LAB checks how AI search describes brands and which sources it cites."}</p>
        </article>
        <aside className="ed-about-side">
          <Kicker>{locale === "zh" ? "我的项目与研究记录" : "PROJECTS & RESEARCH"}</Kicker>
          <h2>{locale === "zh" ? "正在进行" : "Active projects"}</h2>
          <ul>
            <li>PEEKGEO LAB<small>{locale === "zh" ? "查看 AI 如何介绍和引用你的品牌 ↗" : "See how AI describes and cites your brand ↗"}</small></li>
            <li>MemeRadar<small>{locale === "zh" ? "查看热度变化、关联代币和评分方法" : "Heat changes, linked tokens and methodology"}</small></li>
            <li>{locale === "zh" ? "投研日志" : "Research Journal"}<small>{locale === "zh" ? "从第一次判断到最后一次复盘" : "From first thesis to final post-mortem"}</small></li>
          </ul>
        </aside>
      </div>
      <section className="ed-section">
        <SectionHead kicker="RESEARCH FRAMEWORK" title={locale === "zh" ? "研究方法与披露" : "Research method and disclosure"} />
        <div className="ed-principles">
          {principles.map(([kicker, title, body]) => (
            <section className="ed-principle" key={kicker}>
              <Kicker>{kicker}</Kicker>
              <h3>{title}</h3>
              <p>{body}</p>
            </section>
          ))}
        </div>
      </section>
      <section className="ed-about-contact">
        <Kicker>{locale === "zh" ? "联系我" : "CONTACT"}</Kicker>
        <TextLink href={siteConfig.social.twitter} external>X (@0CryptoZero) ↗</TextLink>
        <TextLink href={siteConfig.social.peekgeolab} external>PEEKGEO LAB ↗</TextLink>
        <TextLink href="/llms.txt" external>LLMS.TXT ↗</TextLink>
      </section>
      <div className="ed-risk">{locale === "zh"
        ? "我不发币，不做付费带单，不承诺收益，也不接付费软文或商业喊单。本站内容仅代表个人观点，不构成投资建议。"
        : "I do not launch tokens, offer paid signals, promise returns or accept sponsored shilling. Everything here is personal opinion, not financial advice."}</div>
    </div>
  );
}
