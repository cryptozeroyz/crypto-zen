"use client";

import { useMemo, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { Resource } from "@/lib/commerce";

export default function EditorialResources({ resources, locale }: { resources: Resource[]; locale: Locale }) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const categories = ["all", "template", "research", "checklist", "seo-geo", "general"] as const;
  const labels = {
    all: locale === "zh" ? "全部" : "All",
    template: locale === "zh" ? "运营模板" : "Templates",
    research: locale === "zh" ? "研究框架" : "Research",
    checklist: locale === "zh" ? "检查清单" : "Checklists",
    "seo-geo": "SEO / GEO",
    general: locale === "zh" ? "其他资源" : "Other",
  };
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return resources.filter((item) =>
      (category === "all" || item.category === category) &&
      (!normalized || `${item.title} ${item.titleEn ?? ""} ${item.comment} ${item.commentEn ?? ""} ${item.tags.join(" ")}`.toLowerCase().includes(normalized)),
    );
  }, [resources, category, query]);

  const copy = async (item: Resource) => {
    if (!item.copyText) return;
    try {
      await navigator.clipboard.writeText(item.copyText);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = item.copyText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(item.id);
    window.setTimeout(() => setCopied(null), 1600);
  };

  return (
    <>
      <div className="ed-archive-tools">
        <div className="ed-tabs" role="group" aria-label={locale === "zh" ? "资源分类" : "Resource categories"}>
          {categories.map((value) => <button key={value} className="ed-tab" type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>{labels[value]}</button>)}
        </div>
        <input className="ed-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === "zh" ? "搜索资源" : "Search resources"} aria-label={locale === "zh" ? "搜索资源" : "Search resources"} />
      </div>
      {filtered.length === 0 && <p className="ed-empty">{locale === "zh" ? "没有符合条件的资源。" : "No resources match."}</p>}
      {filtered.map((item) => {
        const comment = locale === "zh" ? item.comment : item.commentEn || item.comment;
        const title = locale === "zh" ? item.title : item.titleEn || item.title;
        const accessNote = locale === "zh" ? item.accessNote : item.accessNoteEn || item.accessNote;
        return (
          <article className="ed-archive-row ed-resource-row" key={item.id}>
            <time className="ed-date">{item.addedAt.replaceAll("-", ".")}</time>
            <span className="ed-category">{labels[item.category]}</span>
            <span className="ed-archive-title">
              {title}
              <small className="ed-archive-subtitle">{comment}</small>
              {accessNote && <small className="ed-resource-note">{accessNote}</small>}
            </span>
            <span className="ed-resource-actions">
              <span className={`ed-tag${item.license === "free" ? " ed-up" : " ed-stage-watch"}`}>{item.license === "free" ? (locale === "zh" ? "免费获取" : "Free") : (locale === "zh" ? "商务咨询" : "Contact")}</span>
              {item.delivery === "copy" && <button type="button" onClick={() => void copy(item)} className="ed-text-link">{copied === item.id ? "COPIED" : (locale === "zh" ? "复制内容" : "Copy")}</button>}
              {item.delivery === "download" && item.fileUrl && <a className="ed-text-link" href={item.fileUrl} target="_blank" rel="noopener noreferrer">{locale === "zh" ? "下载文件 ↗" : "Download ↗"}</a>}
              {item.delivery === "external" && item.url && <a className="ed-text-link" href={item.url} target={item.url.startsWith("https://") ? "_blank" : undefined} rel={item.url.startsWith("https://") ? "noopener noreferrer" : undefined}>{locale === "zh" ? "打开资源 ↗" : "Open resource ↗"}</a>}
              {item.delivery === "contact" && <a className="ed-text-link" href={`/${locale}/work-with-me`}>{locale === "zh" ? "咨询授权 →" : "Licensing inquiry →"}</a>}
            </span>
          </article>
        );
      })}
    </>
  );
}
