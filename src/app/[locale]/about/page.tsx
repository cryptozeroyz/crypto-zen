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
    title: locale === "zh" ? "关于" : "About",
    description: desc,
    alternates: { canonical: `/${locale}/about`, languages: { zh: "/zh/about", en: "/en/about" } },
  };
}

export default function AboutPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const principles = locale === "zh" ? [
    ["01 / EVIDENCE", "先记录，再解释", "保存当时的证据和未知，不用结果倒推一个更完美的过去。"],
    ["02 / FALSIFY", "先写下何时认错", "证伪条件尽量可观察，包括对象、期限和事件。"],
    ["03 / DISCLOSE", "披露利益关系", "持仓、赞助和返佣独立标明，历史披露不被解释为实时状态。"],
  ] : [
    ["01 / EVIDENCE", "Record before explaining", "Preserve evidence and uncertainty instead of rewriting a cleaner past."],
    ["02 / FALSIFY", "Write when to admit error", "Invalidation should be observable: object, horizon and event."],
    ["03 / DISCLOSE", "Disclose conflicts", "Holdings, sponsorship and referrals are separate. Historical disclosure is not a live position."],
  ];
  return (
    <div className="ed-shell">
      <div className="ed-about-grid">
        <article className="ed-about-main">
          <Kicker>CRYPTO × ZEN · INDEPENDENT RESEARCH</Kicker>
          <h1>{locale === "zh" ? "保持好奇，也保留被推翻的证据。" : "Stay curious. Keep the evidence of being wrong."}</h1>
          <p>{locale === "zh"
            ? "我是 CryptoZen（@0CryptoZero），独立 Web3 研究者、链上分析师和开发者。我研究 Meme 如何形成传播、资金何时进入，以及热度退去后还剩下什么。"
            : "I’m CryptoZen (@0CryptoZero), an independent Web3 researcher, on-chain analyst and builder. I study how memes spread, when capital arrives and what remains after attention fades."}</p>
          <p>{locale === "zh"
            ? "我参与过钱包、稳定币、公链生态、DID、NFT 和 Memecoin 交易平台等不同类型的产品建设，做过产品运营、用户增长、社区建设与商业化。这些经历让我习惯同时站在产品和市场两个角度看待 Crypto。"
            : "I’ve helped build wallets, stablecoins, layer-1 ecosystems, DID, NFTs and memecoin trading platforms, across product operations, growth, community and monetization. That experience taught me to view crypto from both product and market perspectives."}</p>
          <p>{locale === "zh"
            ? "这个网站不是喊单频道。每次判断都记录对象、时间、依据、证伪条件和利益关系；每次复盘都允许说明当时缺少什么证据。技术叙事、价格变化和个人盈亏分别呈现。"
            : "This is not a call channel. Every judgment records the object, time, evidence, invalidation and conflicts of interest. Every review can state what evidence was missing. Technical narrative, price and personal P&L stay separate."}</p>
          <p>{locale === "zh"
            ? "我也构建工具。PEEKGEO LAB 研究生成式引擎如何发现、理解并引用内容；Crypto Narrative Radar 则把市场叙事变成可以核对样本和方法的公开账本。"
            : "I also build tools. PEEKGEO LAB studies how generative engines discover, understand and cite content. Crypto Narrative Radar turns market narratives into a public ledger with inspectable samples and methodology."}</p>
        </article>
        <aside className="ed-about-side">
          <Kicker>ACTIVE PROJECTS</Kicker>
          <h2>{locale === "zh" ? "正在进行" : "Active projects"}</h2>
          <ul>
            <li>PEEKGEO LAB<small>{locale === "zh" ? "AI 搜索可见度与研究工具" : "AI search visibility and research tools"}</small></li>
            <li>Crypto Narrative Radar<small>{locale === "zh" ? "公开市场叙事情报与方法说明" : "Public narrative intelligence and methodology"}</small></li>
            <li>Track Record<small>{locale === "zh" ? "带披露与复盘的个人研究档案" : "Personal research with disclosures and post-mortems"}</small></li>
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
        <Kicker>CONTACT</Kicker>
        <TextLink href={siteConfig.social.twitter} external>X (@0CryptoZero) ↗</TextLink>
        <TextLink href={siteConfig.social.peekgeolab} external>PEEKGEO LAB ↗</TextLink>
        <TextLink href="/llms.txt" external>LLMS.TXT ↗</TextLink>
      </section>
      <div className="ed-risk">{locale === "zh"
        ? "不发币、不提供付费带单或收益承诺、不接受付费软文和商业喊单。所有内容仅代表个人观点，不构成投资建议。"
        : "No token launches, paid signals, return promises or sponsored shilling. Everything here is personal opinion, not financial advice."}</div>
    </div>
  );
}
