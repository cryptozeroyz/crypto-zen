import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export default function EditorialFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="ed-shell ed-footer">
      <span>© CRYPTOZEN · {locale === "zh" ? "独立研究" : "INDEPENDENT RESEARCH"}</span>
      <div className="ed-footer-links">
        <a href={siteConfig.social.twitter} target="_blank" rel="noopener noreferrer">X (@0CryptoZero)</a>
        <a href={siteConfig.social.peekgeolab} target="_blank" rel="noopener noreferrer">PEEKGEO LAB</a>
        <Link href={`/${locale}/projects`}>{locale === "zh" ? "独立作品" : "Projects"}</Link>
        <Link href={`/${locale}/work-with-me`}>{locale === "zh" ? "商业合作" : "Work with me"}</Link>
        <a href="/rss.xml">{locale === "zh" ? "订阅 RSS" : "RSS feed"}</a>
        <a href="/llms.txt">{locale === "zh" ? "AI 阅读指南" : "LLMS.TXT"}</a>
        <span>{locale === "zh" ? "仅代表个人观点，不构成投资建议" : "Personal views only. Not financial advice"}</span>
      </div>
    </footer>
  );
}
