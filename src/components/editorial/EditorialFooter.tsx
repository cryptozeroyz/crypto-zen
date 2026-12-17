import type { Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export default function EditorialFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="ed-shell ed-footer">
      <span>© CRYPTOZEN · {locale === "zh" ? "独立研究" : "INDEPENDENT RESEARCH"}</span>
      <div className="ed-footer-links">
        <a href={siteConfig.social.twitter} target="_blank" rel="noopener noreferrer">X (@0CryptoZero)</a>
        <a href={siteConfig.social.peekgeolab} target="_blank" rel="noopener noreferrer">PEEKGEO LAB</a>
        <a href="/rss.xml">RSS</a>
        <a href="/llms.txt">LLMS.TXT</a>
        <span>{locale === "zh" ? "非投资建议" : "NOT FINANCIAL ADVICE"}</span>
      </div>
    </footer>
  );
}
