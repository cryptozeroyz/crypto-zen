import Link from "next/link";
import { getDictionary, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import { readWorks, workName } from "@/lib/works";

export default function SiteFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).shell.footer;
  const works = readWorks();
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="ui-shell">
        <div className="site-footer__grid">
          <section>
            <h2>{t.work}</h2>
            <ul>
              {works.map((work) => (
                <li key={work.id}>
                  {work.url ? (
                    <a href={work.url} target="_blank" rel="noopener noreferrer">
                      {workName(work, locale)} ↗
                    </a>
                  ) : (
                    <Link href={`/${locale}/work`}>{workName(work, locale)}</Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{t.writing}</h2>
            <ul>
              <li>
                <Link href={`/${locale}/writing`}>{t.allPosts}</Link>
              </li>
              <li>
                <Link href={`/${locale}/topics`}>{t.topics}</Link>
              </li>
            </ul>
          </section>
          <section>
            <h2>{t.research}</h2>
            <ul>
              <li>
                <Link href={`/${locale}/dashboard`}>{t.journal}</Link>
              </li>
              <li>
                <Link href={`/${locale}/radar`}>{t.radar}</Link>
              </li>
              <li>
                <Link href={`/${locale}/radar/methodology`}>{t.methodology}</Link>
              </li>
            </ul>
          </section>
          <section>
            <h2>{t.contact}</h2>
            <ul>
              <li>
                <a href={siteConfig.social.twitter} target="_blank" rel="noopener noreferrer">
                  X ({siteConfig.social.twitterHandle}) ↗
                </a>
              </li>
              <li>
                <a href={siteConfig.social.telegram} target="_blank" rel="noopener noreferrer">
                  Telegram ↗
                </a>
              </li>
              <li>
                <a href="/rss.xml">RSS</a>
              </li>
              <li>
                <a href="/llms.txt">llms.txt</a>
              </li>
            </ul>
          </section>
        </div>
        <div className="site-footer__bottom">
          <span>
            © {year} {siteConfig.footer.copyrightName} · {t.tagline}
          </span>
          <span>{t.disclaimer}</span>
        </div>
      </div>
    </footer>
  );
}
