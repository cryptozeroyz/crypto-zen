/**
 * search.ts —— 站内搜索索引（服务端构建，序列化后传给客户端搜索弹窗）
 *
 * 覆盖三类内容：作品 / 文章 / 投研记录。
 * 数据全部来自本地文件，不新增 API 路由（Vercel 函数额度已满）。
 */

import fs from "fs";
import path from "path";
import { getAllPosts } from "@/lib/posts";
import { readWorks, workName, workSummary } from "@/lib/works";
import { safeTokenSlug } from "@/lib/coin-format";
import type { Locale } from "@/lib/i18n";

export type SearchEntryType = "work" | "post" | "call";

export interface SearchEntry {
  type: SearchEntryType;
  title: string;
  sub: string;
  /** 站内路径或外部链接（外部链接在弹窗里用新窗口打开） */
  href: string;
  /** 参与匹配的关键词（已小写） */
  keywords: string;
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

interface CallRecordLite {
  call?: {
    symbol?: string;
    tokenName?: string;
    contractAddress?: string;
    thesis?: string;
    narrative?: string;
  };
}

function readCallEntries(locale: Locale): SearchEntry[] {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), "content", "calls.json"), "utf8");
    const list = JSON.parse(raw) as CallRecordLite[];
    const seen = new Set<string>();
    const entries: SearchEntry[] = [];
    for (const record of Array.isArray(list) ? list : []) {
      const call = record?.call;
      if (!call?.symbol) continue;
      const slug = safeTokenSlug(call.symbol);
      if (seen.has(slug)) continue;
      seen.add(slug);
      entries.push({
        type: "call",
        title: `${call.symbol}${call.tokenName ? ` · ${call.tokenName}` : ""}`,
        sub: clip(call.thesis || call.narrative || "", 80),
        href: `/${locale}/token/${slug}`,
        keywords: `${call.symbol} ${call.tokenName ?? ""} ${call.contractAddress ?? ""}`.toLowerCase(),
      });
    }
    return entries;
  } catch (error) {
    console.error("[search] 读取 content/calls.json 失败:", error);
    return [];
  }
}

/** 构建当前语言的搜索索引（顺序：作品 → 文章 → 投研） */
export function buildSearchIndex(locale: Locale): SearchEntry[] {
  const works: SearchEntry[] = readWorks().map((work) => ({
    type: "work",
    title: workName(work, locale),
    sub: clip(workSummary(work, locale), 80),
    href: work.url ?? `/${locale}/work`,
    keywords: `${work.name} ${work.nameEn ?? ""} ${work.tags.join(" ")} ${work.tagsEn?.join(" ") ?? ""}`.toLowerCase(),
  }));

  const posts: SearchEntry[] = getAllPosts(locale).map((post) => ({
    type: "post",
    title: post.title,
    sub: clip(post.excerpt, 80),
    href: `/${locale}/writing/${post.slug}`,
    keywords: `${post.title} ${post.tags.join(" ")}`.toLowerCase(),
  }));

  return [...works, ...posts, ...readCallEntries(locale)];
}
