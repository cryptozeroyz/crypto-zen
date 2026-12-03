"use client";

/**
 * RadarNav.tsx —— Radar 栏目子导航（热度榜 / 每日简报 / 方法说明）
 * 修复「简报在前台没有入口」：所有 Radar 页面顶部统一出现。
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";

export default function RadarNav({ locale, t }: { locale: string; t: Dictionary }) {
  const pathname = usePathname();
  const items = [
    { href: `/${locale}/radar`, label: t.radar.nav, exact: true },
    { href: `/${locale}/radar/briefs`, label: t.radar.briefs.title, exact: false },
    { href: `/${locale}/radar/methodology`, label: t.radar.methodology.title, exact: false },
  ];
  return (
    <nav aria-label="MemeRadar sections" className="mb-6 flex gap-1 rounded-xl border border-line bg-black/[0.02] p-1 dark:bg-white/[0.03]">
      {items.map((it) => {
        const active = it.exact ? pathname === it.href : pathname.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={`flex-1 rounded-lg px-3 py-2 text-center text-xs font-medium transition-colors sm:text-sm ${
              active ? "bg-white text-heading shadow-sm dark:bg-white/10" : "text-muted hover:text-heading"
            }`}
          >
            {it.label}
          </Link>
        );
      })}
      <span
        className="hidden items-center self-center whitespace-nowrap rounded-full border border-accent/50 bg-accent/10 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-accent-deep sm:flex"
        title={t.radar.alphaNote}
      >
        {t.radar.alphaBadge}
      </span>
    </nav>
  );
}
