"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PostMeta } from "@/lib/posts";
import type { Locale } from "@/lib/i18n";

type Filter = "all" | PostMeta["category"];

export default function EditorialArchive({ posts, locale, groupByYear = false }: { posts: PostMeta[]; locale: Locale; groupByYear?: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return posts.filter((post) =>
      (filter === "all" || post.category === filter) &&
      (!normalized || `${post.title} ${post.excerpt} ${post.tags.join(" ")}`.toLowerCase().includes(normalized)),
    );
  }, [posts, filter, query]);
  const years = groupByYear ? [...new Set(filtered.map((post) => post.date.slice(0, 4)))] : [];

  const renderRow = (post: PostMeta) => (
    <Link className="ed-archive-row" data-category={post.category} key={post.slug} href={`/${locale}/writing/${post.slug}`}>
      <time className="ed-date" dateTime={post.date}>{post.date.replaceAll("-", ".")}</time>
      <span className="ed-category">{post.category === "research" ? "Research" : post.category === "ops" ? "Ops & GEO" : "Notes"}</span>
      <span className="ed-archive-title">
        {post.title}
        {post.excerpt && <small className="ed-archive-subtitle">{post.excerpt}</small>}
      </span>
      <span className="ed-readtime">{locale === "zh" ? `约 ${post.readingTime} 分钟 →` : `${String(post.readingTime).padStart(2, "0")} MIN →`}</span>
    </Link>
  );

  return (
    <>
      <div className="ed-archive-tools">
        <div className="ed-tabs" role="group" aria-label={locale === "zh" ? "文章分类" : "Article categories"}>
          {(["all", "research", "essay", "ops"] as const).map((value) => (
            <button key={value} className="ed-tab" type="button" data-filter={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {locale === "zh"
                ? value === "all" ? "全部" : value === "research" ? "项目研究" : value === "essay" ? "观察与随笔" : "产品运营与 AI 搜索"
                : value === "all" ? "ALL" : value === "research" ? "RESEARCH" : value === "essay" ? "NOTES" : "OPS & GEO"}
            </button>
          ))}
        </div>
        <input className="ed-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === "zh" ? "搜索文章" : "SEARCH ARTICLES"} aria-label={locale === "zh" ? "搜索文章" : "Search articles"} />
      </div>
      {filtered.length === 0 && <p className="ed-empty">{locale === "zh" ? "没有符合条件的文章。" : "No articles match these filters."}</p>}
      {groupByYear ? years.map((year) => (
        <section key={year} aria-labelledby={`year-${year}`}>
          <h3 className="ed-year-label" id={`year-${year}`}>{locale === "zh" ? `${year} 年 · ${filtered.filter((post) => post.date.startsWith(year)).length} 篇` : `${year} / ${filtered.filter((post) => post.date.startsWith(year)).length} ENTRIES`}</h3>
          {filtered.filter((post) => post.date.startsWith(year)).map(renderRow)}
        </section>
      )) : filtered.map(renderRow)}
    </>
  );
}
