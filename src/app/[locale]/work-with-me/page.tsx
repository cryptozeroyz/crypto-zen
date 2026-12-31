import type { Metadata } from "next";
import { notFound } from "next/navigation";
import InquiryForm from "@/components/work/InquiryForm";
import { Kicker, PageIntro, SectionHead, TextLink } from "@/components/editorial/EditorialPrimitives";
import { SERVICES } from "@/lib/services";
import { isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "zh" ? "商业合作 · CryptoZen" : "Work With Me · CryptoZen",
    description: locale === "zh"
      ? "Web3 产品运营、项目研究、GEO 品牌可见度、官网与文档中心、公开数据看板及运营 SOP 合作。"
      : "Web3 product operations, project research, GEO visibility, websites, documentation hubs, public dashboards and operations SOPs.",
    alternates: { canonical: `/${locale}/work-with-me`, languages: { zh: "/zh/work-with-me", en: "/en/work-with-me", "x-default": "/zh/work-with-me" } },
  };
}

export default function WorkWithMePage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: locale === "zh" ? "CryptoZen 商业合作" : "Work With CryptoZen",
    provider: { "@type": "Person", name: "CryptoZen", url: siteConfig.url },
    areaServed: "Worldwide",
    serviceType: SERVICES.map((service) => locale === "zh" ? service.title : service.titleEn),
    url: `${siteConfig.url}/${locale}/work-with-me`,
    description: locale === "zh"
      ? "Web3 产品运营、项目研究、GEO、网站建设、公开数据看板和运营 SOP 咨询，不提供投资建议或交易信号。"
      : "Web3 operations, research, GEO, websites, public dashboards and operations SOPs. No investment advice or trading signals.",
  };
  return (
    <div className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageIntro
        eyebrow="WORK WITH ME"
        title={locale === "zh" ? "把复杂问题，整理成可执行的下一步。" : "Turn complex problems into an executable next step."}
        lead={locale === "zh"
          ? "我提供 Web3 产品运营、项目研究、GEO 品牌可见度、网站建设、公开数据看板和运营流程合作。每项合作先明确问题、交付内容与边界，再决定时间和费用。"
          : "I work on Web3 operations, project research, GEO visibility, websites, public dashboards and operations SOPs. Every engagement starts with clear problems, deliverables and boundaries before scope and fees."}
      />
      <section className="ed-section" aria-labelledby="services-title">
        <SectionHead kicker="SERVICES" title={locale === "zh" ? "合作方向" : "Services"} aside={<span>{locale === "zh" ? "按项目评估" : "Scoped per project"}</span>} id="services-title" />
        <div className="ed-service-list">
          {SERVICES.map((service, index) => {
            const title = locale === "zh" ? service.title : service.titleEn;
            const summary = locale === "zh" ? service.summary : service.summaryEn;
            const delivery = locale === "zh" ? service.delivery : service.deliveryEn;
            const audience = locale === "zh" ? service.audience : service.audienceEn;
            const mode = locale === "zh" ? service.mode : service.modeEn;
            return (
              <article className="ed-service-row" key={service.id} id={service.id}>
                <span className="ed-service-index">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h2>{title}</h2>
                  <p className="ed-service-summary">{summary}</p>
                  <div className="ed-service-details">
                    <section>
                      <h3>{locale === "zh" ? "交付内容" : "Deliverables"}</h3>
                      <ul>{delivery.map((item) => <li key={item}>{item}</li>)}</ul>
                    </section>
                    <section>
                      <h3>{locale === "zh" ? "适用对象" : "Best for"}</h3>
                      <p>{audience}</p>
                      <h3>{locale === "zh" ? "合作方式" : "How it works"}</h3>
                      <p>{mode}</p>
                    </section>
                  </div>
                  <a className="ed-text-link" href="#contact">{locale === "zh" ? "咨询这个方向 →" : "Discuss this service →"}</a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ed-section ed-contact-section" id="contact" aria-labelledby="contact-title">
        <SectionHead kicker="START A CONVERSATION" title={locale === "zh" ? "说说你正在解决的问题" : "Tell me about the problem"} aside={<span>{locale === "zh" ? "商务咨询，不构成投资建议" : "Business inquiries only"}</span>} id="contact-title" />
        <div className="ed-contact-grid">
          <div>
            <Kicker>{locale === "zh" ? "信息接收方" : "Recipient"}</Kicker>
            <p className="ed-page-lead">{locale === "zh"
              ? "合作咨询由 CryptoZen 与 PEEK GEO LAB 接收，仅用于本次沟通。你会在提交前看到同样的告知并主动勾选同意。"
              : "Inquiries are received by CryptoZen and PEEK GEO LAB for this conversation only. You will see this notice and be asked to consent before submitting."}</p>
          </div>
          <InquiryForm locale={locale} services={SERVICES} />
        </div>
      </section>

      <section className="ed-boundary">
        <Kicker>{locale === "zh" ? "合作边界" : "Boundaries"}</Kicker>
        <p>{locale === "zh"
          ? "不提供代币发行推广、投资建议、交易信号、收益承诺或资金托管。商业合作会单独披露，不改变研究记录、原始判断和数据口径。第三方品牌与资产仍归原权利人所有。"
          : "No token promotion, investment advice, trading signals, return promises or custody. Commercial work is disclosed separately and never changes research records or methodology. Third-party brands and assets remain the property of their owners."}</p>
        <div className="ed-method-note">
          <TextLink href={`/${locale}/projects`}>{locale === "zh" ? "查看独立开发作品 →" : "View independent projects →"}</TextLink>
          <TextLink href={`/${locale}/resources`}>{locale === "zh" ? "查看运营资源 →" : "View resources →"}</TextLink>
        </div>
      </section>
    </div>
  );
}
