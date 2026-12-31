"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";

export default function EditorialHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const other = locale === "zh" ? "en" : "zh";
  const rest = (pathname.startsWith(`/${locale}`) ? pathname.slice(locale.length + 1) : pathname) || "/";
  const switchPath = `/${other}${rest}`;

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };

  const switchLocale = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    try {
      document.cookie = `cz_locale=${other};path=/;max-age=31536000`;
    } catch {}
    window.location.assign(`${switchPath}${window.location.search}${window.location.hash}`);
  };

  return (
    <header className="ed-masthead">
      <div className="ed-shell ed-masthead-inner">
        <Link href={`/${locale}`} className="ed-brand" aria-label="CryptoZen home">
          <span className="ed-brand-mark" aria-hidden="true" />
          CRYPTOZEN
        </Link>
        <nav className="ed-nav" aria-label={locale === "zh" ? "主导航" : "Main navigation"}>
          <Link href={`/${locale}/writing`}>{locale === "zh" ? "文章" : "Writing"}</Link>
          <Link href={`/${locale}/dashboard`}>{locale === "zh" ? "投研日志" : "Journal"}</Link>
          <Link href={`/${locale}/radar`}>{locale === "zh" ? "叙事雷达" : "Radar"}</Link>
          <Link href={`/${locale}/projects`}>{locale === "zh" ? "作品" : "Projects"}</Link>
          <Link href={`/${locale}/work-with-me`}>{locale === "zh" ? "合作" : "Work"}</Link>
          <Link href={`/${locale}/about`}>{locale === "zh" ? "关于我" : "About"}</Link>
        </nav>
        <div className="ed-header-tools">
          <a className="ed-lang-toggle" href={switchPath} onClick={switchLocale} aria-label={locale === "zh" ? "Switch to English" : "切换为中文"}>
            {locale === "zh" ? "EN" : "中"}
          </a>
          <button className="ed-theme-toggle" type="button" onClick={toggleTheme} aria-label={theme === "light" ? "Switch to ink theme" : "Switch to paper theme"}>
            {theme === "light" ? "INK" : "PAPER"}
          </button>
        </div>
      </div>
    </header>
  );
}
