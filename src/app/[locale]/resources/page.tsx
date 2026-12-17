/**
 * [locale]/resources —— 好物推荐页（静态）
 * 图书 / 物品 / 工具 / 资料 四类，客户端筛选与一键复制。
 */

import type { Metadata } from "next";
import ResourcesClient from "@/components/ResourcesClient";
import { PageIntro } from "@/components/editorial/EditorialPrimitives";
import { getLinks } from "@/lib/links";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";

export function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  return {
    title: t.resources.title,
    description: t.resources.intro,
    alternates: {
      canonical: `/${locale}/resources`,
      languages: {
        zh: `/zh/resources`,
        en: `/en/resources`,
        "x-default": `/zh/resources`,
      },
    },
  };
}

export default function ResourcesPage({
  params,
}: {
  params: { locale: string };
}) {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);
  const links = getLinks();

  return (
    <div className="ed-shell">
      <PageIntro eyebrow="RESOURCES" title={t.resources.title} lead={t.resources.intro} />
      <p className="ed-method-note">🛈 {t.resources.note}</p>
      <ResourcesClient links={links} t={t} />
    </div>
  );
}
