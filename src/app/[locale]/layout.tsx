/**
 * [locale]/layout.tsx —— 公开站点的语言布局
 * 按语言渲染 Header / Footer 与 SEO 元数据，admin 与 api 路由不经过这里。
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locales, isLocale, getDictionary } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import EditorialFooter from "@/components/editorial/EditorialFooter";
import EditorialHeader from "@/components/editorial/EditorialHeader";
import SkipLink from "@/components/SkipLink";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Metadata {
  const locale = isLocale(params.locale) ? params.locale : "zh";
  const t = getDictionary(locale);

  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: t.meta.defaultTitle,
      template: t.meta.titleTemplate,
    },
    description: t.meta.description,
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "zh_CN",
      url: `/${locale}`,
      siteName: "CryptoZen",
      title: t.meta.defaultTitle,
      description: t.meta.description,
    },
    twitter: {
      card: "summary_large_image",
      title: t.meta.defaultTitle,
      description: t.meta.description,
      creator: siteConfig.social.twitterHandle,
    },
  };
}

export default function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = getDictionary(locale);

  return (
    <>
      <SkipLink label={t.nav.skipToContent} />
      <EditorialHeader locale={locale} />
      <main id="main-content" className="ed-app flex-1 pt-16">
        {children}
      </main>
      <EditorialFooter locale={locale} />
    </>
  );
}
