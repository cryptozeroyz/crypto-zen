"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";
import ThemeToggle from "@/components/ThemeToggle";

const PRIMARY = [
  { zh: "研究日志", en: "Journal", href: "/dashboard" },
  { zh: "叙事雷达", en: "Radar", href: "/radar" },
  { zh: "研究文章", en: "Writing", href: "/writing" },
  { zh: "关于我", en: "About", href: "/about" },
] as const;

const MORE = [
  { zh: "方程式新闻", en: "News", href: "/news" },
  { zh: "雷达简报", en: "Radar briefs", href: "/radar/briefs" },
  { zh: "主题索引", en: "Topics", href: "/topics" },
  { zh: "资源推荐", en: "Resources", href: "/resources" },
  { zh: "每日好运签", en: "Daily Zen", href: "/alpha" },
] as const;

function activePath(pathname: string, locale: Locale, href: string) {
  const base = `/${locale}${href}`;
  return pathname === base || pathname.startsWith(`${base}/`);
}

export default function TopBar({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const t = getDictionary(locale);

  useEffect(() => {
    setMenuOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menuRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [moreOpen]);

  const other = locale === "zh" ? "en" : "zh";
  const rest = (pathname.startsWith(`/${locale}`) ? pathname.slice(locale.length + 1) : pathname) || "/";
  const switchPath = `/${other}${rest}`;
  const switchLocale = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    try {
      document.cookie = `cz_locale=${other};path=/;max-age=31536000`;
    } catch {}
    window.location.assign(`${switchPath}${window.location.search}${window.location.hash}`);
  };

  const showBottom =
    pathname === `/${locale}` ||
    pathname === `/${locale}/dashboard` ||
    pathname === `/${locale}/radar` ||
    pathname === `/${locale}/writing`;

  return (
    <>
      <header className="cz-header">
        <div className="cz-header-in">
          <Link href={`/${locale}`} className="cz-brand" aria-label={t.nav.homeAria}>
            <Image src="/avatar.png" alt="" width={36} height={36} className="cz-brand-avatar" priority />
            <span>
              <strong>CryptoZen</strong>
              <small>@0CryptoZero</small>
            </span>
          </Link>

          <nav className="cz-primary" aria-label={locale === "zh" ? "主导航" : "Main navigation"}>
            {PRIMARY.map((item) => (
              <Link
                key={item.href}
                href={`/${locale}${item.href}`}
                className={activePath(pathname, locale, item.href) ? "active" : ""}
                aria-current={activePath(pathname, locale, item.href) ? "page" : undefined}
              >
                {item[locale]}
              </Link>
            ))}
          </nav>

          <div className="cz-tools">
            <a href={siteConfig.social.twitter} target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" className="cz-social-link">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2.1h3.7l-8.1 9.3 9.5 12.5h-7.5l-5.9-7.7-6.7 7.7H.2l8.7-9.9L0 2.1h7.7l5.3 7 5.9-7z" /></svg>
            </a>
            <a href={siteConfig.social.telegram} target="_blank" rel="noopener noreferrer" aria-label="Telegram" className="cz-social-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.6L2.7 11.8c-.9.3-.9 1.6.1 1.9l4.8 1.5 1.9 5.7c.3.8 1.2 1 1.8.4l2.6-2.5 4.9 3.6c.7.4 1.6.1 1.8-.7l3.2-15.3c.2-.9-.6-1.6-1.5-1.3z" /></svg>
            </a>
            <Link className="cz-tool-link cz-desktop-tool" href={`/${locale}/bookmarks`}>
              {locale === "zh" ? "收藏" : "Saved"}
            </Link>
            <div className="cz-more cz-desktop-tool" ref={moreRef}>
              <button type="button" onClick={() => setMoreOpen((value) => !value)} aria-expanded={moreOpen} aria-haspopup="menu">
                {locale === "zh" ? "更多" : "More"} <span aria-hidden="true">⌄</span>
              </button>
              {moreOpen && (
                <div className="cz-more-menu" role="menu">
                  {MORE.map((item) => (
                    <Link key={item.href} href={`/${locale}${item.href}`} role="menuitem">
                      {item[locale]}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <a className="cz-lang cz-desktop-tool" href={switchPath} onClick={switchLocale} aria-label={t.nav.switchLang}>
              {locale === "zh" ? "EN" : "中"}
            </a>
            <span className="cz-desktop-tool"><ThemeToggle labels={t.theme} /></span>
            <button
              ref={menuButtonRef}
              type="button"
              className="cz-menu-button"
              aria-label={menuOpen ? (locale === "zh" ? "关闭菜单" : "Close menu") : t.nav.menu}
              aria-expanded={menuOpen}
              aria-controls="mobile-site-menu"
              onClick={() => setMenuOpen((value) => !value)}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && <button className="cz-menu-mask" aria-label={locale === "zh" ? "关闭菜单" : "Close menu"} onClick={() => setMenuOpen(false)} />}
      <nav
        ref={menuRef}
        id="mobile-site-menu"
        className={`cz-mobile-menu${menuOpen ? " open" : ""}`}
        aria-hidden={!menuOpen}
        aria-label={locale === "zh" ? "移动端导航" : "Mobile navigation"}
      >
        <div className="cz-mobile-menu-inner">
          {[...PRIMARY, ...MORE].map((item) => (
            <Link key={item.href} href={`/${locale}${item.href}`} tabIndex={menuOpen ? 0 : -1}>
              <span>{item[locale]}</span>
              <small>{item[other]}</small>
            </Link>
          ))}
          <Link href={`/${locale}/bookmarks`} tabIndex={menuOpen ? 0 : -1}>
            <span>{locale === "zh" ? "我的收藏" : "Saved articles"}</span>
            <small>{locale === "zh" ? "Saved" : "收藏"}</small>
          </Link>
          <div className="cz-mobile-settings">
            <a href={switchPath} onClick={switchLocale} tabIndex={menuOpen ? 0 : -1}>
              {locale === "zh" ? "English" : "中文"}
            </a>
            <ThemeToggle labels={t.theme} />
          </div>
        </div>
      </nav>

      {showBottom && (
        <nav className="cz-bottom-nav" aria-label={locale === "zh" ? "快捷导航" : "Quick navigation"}>
          {[{ zh: "首页", en: "Home", href: "" }, ...PRIMARY.slice(0, 3)].map((item) => {
            const active = item.href === "" ? pathname === `/${locale}` : activePath(pathname, locale, item.href);
            return (
              <Link key={item.href || "home"} href={`/${locale}${item.href}`} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
                {item[locale]}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
