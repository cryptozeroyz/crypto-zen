"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { SearchEntry } from "@/lib/search";
import SearchDialog, { type SearchDialogLabels } from "./SearchDialog";

export interface SiteHeaderLabels {
  brandAria: string;
  nav: { work: string; writing: string; journal: string; radar: string; about: string };
  search: string;
  searchShortcut: string;
  searchOpen: string;
  menuOpen: string;
  menuClose: string;
  langLabel: string;
  langAria: string;
  themeDark: string;
  themeLight: string;
  themeAria: string;
  searchDialog: SearchDialogLabels;
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      {open ? <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" /> : <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />}
    </svg>
  );
}

export default function SiteHeader({
  locale,
  labels,
  searchIndex,
}: {
  locale: Locale;
  labels: SiteHeaderLabels;
  searchIndex: SearchEntry[];
}) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const other = locale === "zh" ? "en" : "zh";
  const rest = (pathname.startsWith(`/${locale}`) ? pathname.slice(locale.length + 1) : pathname) || "/";
  const switchPath = `/${other}${rest}`;

  const items = [
    { href: `/${locale}/work`, label: labels.nav.work },
    { href: `/${locale}/writing`, label: labels.nav.writing },
    { href: `/${locale}/dashboard`, label: labels.nav.journal },
    { href: `/${locale}/radar`, label: labels.nav.radar },
    { href: `/${locale}/about`, label: labels.nav.about },
  ];
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setDrawerOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const locked = drawerOpen || searchOpen;
    document.body.style.overflow = locked ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen, searchOpen]);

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

  const themeLabel = theme === "light" ? labels.themeDark : labels.themeLight;

  return (
    <>
      <header className="site-header">
        <div className="ui-shell site-header__inner">
          <Link href={`/${locale}`} className="site-brand" aria-label={labels.brandAria}>
            <span className="site-brand__mark" aria-hidden="true" />
            CRYPTOZEN
          </Link>
          <nav className="site-nav" aria-label={labels.brandAria}>
            {items.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="site-tools">
            <button type="button" className="site-search-btn" onClick={() => setSearchOpen(true)} aria-label={labels.searchOpen}>
              <SearchIcon />
              {labels.search}
              <kbd>{labels.searchShortcut}</kbd>
            </button>
            <a className="site-tool" href={switchPath} onClick={switchLocale} aria-label={labels.langAria}>
              {labels.langLabel}
            </a>
            <button type="button" className="site-tool" onClick={toggleTheme} aria-label={labels.themeAria}>
              {themeLabel}
            </button>
            <button
              type="button"
              className="site-burger"
              onClick={() => setDrawerOpen((open) => !open)}
              aria-expanded={drawerOpen}
              aria-label={drawerOpen ? labels.menuClose : labels.menuOpen}
            >
              <MenuIcon open={drawerOpen} />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <nav className="site-drawer" aria-label={labels.menuOpen}>
          {items.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
          <div className="site-drawer__tools">
            <button type="button" className="site-tool" onClick={() => setSearchOpen(true)}>
              <SearchIcon />
              {labels.search}
            </button>
            <a className="site-tool" href={switchPath} onClick={switchLocale} aria-label={labels.langAria}>
              {labels.langLabel}
            </a>
            <button type="button" className="site-tool" onClick={toggleTheme} aria-label={labels.themeAria}>
              {themeLabel}
            </button>
          </div>
        </nav>
      )}

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} entries={searchIndex} labels={labels.searchDialog} />
    </>
  );
}
