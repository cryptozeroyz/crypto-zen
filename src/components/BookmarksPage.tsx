"use client";

/**
 * BookmarksPage —— 我的收藏（localStorage）
 * 文章页星标收藏的文章在此列出；浏览历史功能已下线。
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Locale } from "@/lib/i18n";

interface Saved {
  slug: string;
  title: string;
}

export default function BookmarksPage({ locale, posts }: { locale: Locale; posts: Array<{ slug: string; title: string }> }) {
  const [saved, setSaved] = useState<Saved[] | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("cz_bookmarks");
      const list: Saved[] = raw ? JSON.parse(raw) : [];
      const map = new Map(posts.map((p) => [p.slug, p.title]));
      setSaved(
        list
          .map((s) => ({ slug: s.slug, title: map.get(s.slug) ?? s.title }))
          .filter((s) => map.has(s.slug))
      );
    } catch {
      setSaved([]);
    }
  }, [locale]);

  return (
    <div className="ed-shell ed-section">
      <header className="ed-page-intro">
        <div className="ed-breadcrumb">CRYPTOZEN / SAVED</div>
        <h1 className="ed-page-title">{locale === "zh" ? "我的收藏" : "Saved articles"}</h1>
        <p className="ed-page-lead">{locale === "zh" ? "收藏只保存在本设备。" : "Saved on this device only."}</p>
      </header>
      {saved === null ? null : saved.length === 0 ? (
        <p className="ed-empty">
          {locale === "zh" ? "还没有收藏。读文章时点星标即可收进来。" : "No saved articles yet."}
        </p>
      ) : (
        <ul className="p-0 list-none">
          {saved.map((s) => (
            <li key={s.slug}>
              <Link href={`/${locale}/writing/${s.slug}`} className="ed-archive-row">
                <span className="ed-date">SAVED</span>
                <span className="ed-category">{locale === "zh" ? "收藏" : "Saved"}</span>
                <span className="ed-archive-title">{s.title}</span>
                <span className="ed-readtime">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
