import type { Metadata } from "next";
import EditorialResources from "@/components/editorial/EditorialResources";
import { PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getResources } from "@/lib/commerce";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  return {
    title: locale === "zh" ? "运营资源 · CryptoZen" : "Operations Resources · CryptoZen",
    description: locale === "zh"
      ? "产品运营模板、活动策划、PRD、Web3 项目研究框架、上线检查清单及 SEO/GEO 工具资源。"
      : "Operations templates, event planning, PRD, Web3 research frameworks, launch checklists and SEO/GEO resources.",
    alternates: { canonical: `/${locale}/resources`, languages: { zh: "/zh/resources", en: "/en/resources", "x-default": "/zh/resources" } },
  };
}

export default async function ResourcesPage({ params }: { params: { locale: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const resources = await getResources();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: locale === "zh" ? "CryptoZen 运营资源" : "CryptoZen Operations Resources",
    numberOfItems: resources.length,
    itemListElement: resources.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: locale === "zh" ? item.title : item.titleEn || item.title,
      description: locale === "zh" ? item.comment : item.commentEn || item.comment,
      url: item.url ? new URL(item.url, siteConfig.url).toString() : `${siteConfig.url}/${locale}/resources#${item.id}`,
    })),
  };
  return (
    <div className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageIntro
        eyebrow="OPERATIONS RESOURCES"
        title={locale === "zh" ? "运营资源" : "Operations resources"}
        lead={locale === "zh"
          ? "把实际项目中用过的研究框架、模板和检查清单整理出来，免费复制使用。需要商业授权或定制时，请先咨询合作范围。"
          : "Research frameworks, templates and checklists from real projects, free to copy and adapt. Commercial licensing or customization starts with a scope conversation."}
      />
      <EditorialResources resources={resources} locale={locale} />
      <div className="ed-method-note">
        <span>{locale === "zh" ? "当前资源仅提供免费获取或商务咨询，不提供在线支付。" : "Resources are available free or through a business inquiry. Online payment is not offered."}</span>
      </div>
    </div>
  );
}
