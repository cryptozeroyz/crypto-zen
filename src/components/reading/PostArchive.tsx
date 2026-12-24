"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui";
import type { Locale } from "@/lib/i18n";
import type { PostCategory, PostMeta } from "@/lib/posts";

type Filter = "all" | PostCategory;

export interface PostArchiveLabels {
  searchPh: string;
  categories: string;
  all: string;
  empty: string;
  count: string;
  yearCount: string;
  readMinutes: string;
  category: Record<PostCategory, string>;
}

const FILTERS: Filter[] = ["all", "research", "essay", "ops"];

/** 文章列表：分类胶囊 + 搜索框 + 按年分组，摘要两行截断 */
export default function PostArchive({ posts, locale, labels }: { posts: PostMeta[]; locale: Locale; labels: PostArchiveLabels }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return posts.filter(
      (post) =>
        (filter === "all" || post.category === filter) &&
        (!normalized || `${post.title} ${post.excerpt} ${post.tags.join(" ")}`.toLowerCase().includes(normalized)),
    );
  }, [posts, filter, query]);

  const years = useMemo(() => [...new Set(filtered.map((post) => post.date.slice(0, 4)))], [filtered]);

  return (
    <>
      <div className="archive-tools">
        <div className="archive-pills" role="group" aria-label={labels.categories}>
          {FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              className="archive-pill"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value === "all" ? labels.all : labels.category[value]}
            </button>
          ))}
        </div>
        <Input
          className="archive-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.searchPh}
          aria-label={labels.searchPh}
        />
      </div>

      <p className="archive-count">{labels.count.replace("{n}", String(filtered.length))}</p>

      {filtered.length === 0 && <p className="archive-empty">{labels.empty}</p>}

      {years.map((year) => {
        const items = filtered.filter((post) => post.date.startsWith(year));
        return (
          <section key={year} aria-labelledby={`archive-year-${year}`}>
            <h2 className="archive-year" id={`archive-year-${year}`}>
              {labels.yearCount.replace("{year}", year).replace("{n}", String(items.length))}
            </h2>
            {items.map((post) => (
              <Link className="archive-row" key={post.slug} href={`/${locale}/writing/${post.slug}`}>
                <time dateTime={post.date}>{post.date.replaceAll("-", ".")}</time>
                <span>
                  <span className="archive-row__title">{post.title}</span>
                  {post.excerpt && <span className="archive-row__excerpt">{post.excerpt}</span>}
                </span>
                <span className="archive-row__meta">{labels.readMinutes.replace("{n}", String(post.readingTime))}</span>
              </Link>
            ))}
          </section>
        );
      })}
    </>
  );
}
