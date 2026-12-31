/**
 * sitemap.ts —— 自动生成 sitemap.xml（含中英 alternates 互指）
 *
 * lastModified 尽量取内容自身的变更时间（文章日期 / 投研最近活动 / 雷达最近采集），
 * 不用「当前时间」——否则每次抓取都声称全站刚更新，搜索引擎会降低对 lastmod 的信任。
 */

import fs from "fs";
import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/siteConfig";
import { getAllPosts } from "@/lib/posts";
import { safeTokenSlug } from "@/lib/coin-format";

/* 不收录：/news（noindex 聚合页）、/bookmarks（私人收藏）、/admin（后台） */
const PAGES = ["", "/dashboard", "/writing", "/topics", "/work", "/projects", "/work-with-me", "/alpha", "/resources", "/about", "/radar", "/radar/methodology", "/radar/briefs"];

/* MemeRadar 叙事页与简报来自 VPS 上的 SQLite（构建机上不存在）：
   force-dynamic 保证 sitemap 永远在运行期生成，叙事与简报 URL 即时进入、无陈旧窗口。
   sitemap 请求频率极低（搜索引擎每日数次），每次现算成本可忽略。 */
export const dynamic = "force-dynamic";

type RadarQueries = typeof import("@/lib/radar/queries");

function radar(): RadarQueries | null {
  try {
    // 动态 require：构建期没有 DB 文件时安静返回空
    return require("@/lib/radar/queries") as RadarQueries;
  } catch {
    return null;
  }
}

function radarSlugs(): string[] {
  try {
    return radar()?.getNarrativeSlugs() ?? [];
  } catch {
    return [];
  }
}

function briefDates(): string[] {
  try {
    const q = radar();
    if (!q) return [];
    return [...new Set([...q.getBriefs("zh", 60), ...q.getBriefs("en", 60)].map((b) => b.brief_date))];
  } catch {
    return [];
  }
}

function radarUpdatedAt(): Date | undefined {
  try {
    const t = radar()?.getDataFreshness();
    return t ? new Date(t * 1000) : undefined;
  } catch {
    return undefined;
  }
}

type CallRow = {
  call?: { symbol?: string; narrativeType?: string; calledAt?: string };
  updates?: Array<{ at?: string }>;
  outcome?: { closedAt?: string } | null;
};

/** 站内时间一律是 UTC+8 的无时区字符串 */
function parseAt(iso: string | undefined): number {
  if (!iso) return NaN;
  return Date.parse(/[zZ]|[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}+08:00`);
}

function activityOf(row: CallRow): number {
  const times = [
    parseAt(row.call?.calledAt),
    ...(row.updates ?? []).map((update) => parseAt(update.at)),
    parseAt(row.outcome?.closedAt),
  ].filter((t) => Number.isFinite(t));
  return times.length > 0 ? Math.max(...times) : NaN;
}

/** 代币 symbol 与叙事主题（读取 calls.json，缺失则不包含），附带各自的最近活动时间 */
function callMeta(): { symbols: Array<{ slug: string; lastModified?: Date }>; topics: Array<{ topic: string; lastModified?: Date }> } {
  try {
    const raw = fs.readFileSync("content/calls.json", "utf8");
    const list = JSON.parse(raw) as CallRow[];
    const symbols = new Map<string, number>();
    const topics = new Map<string, number>();
    for (const row of list) {
      const at = activityOf(row);
      const slug = row?.call?.symbol ? safeTokenSlug(row.call.symbol) : null;
      if (slug) symbols.set(slug, Math.max(symbols.get(slug) ?? NaN, at));
      const topic = row?.call?.narrativeType;
      if (topic) topics.set(topic, Math.max(topics.get(topic) ?? NaN, at));
    }
    const toDate = (at: number) => (Number.isFinite(at) ? new Date(at) : undefined);
    return {
      symbols: [...symbols.entries()].map(([slug, at]) => ({ slug, lastModified: toDate(at) })),
      topics: [...topics.entries()].map(([topic, at]) => ({ topic, lastModified: toDate(at) })),
    };
  } catch {
    return { symbols: [], topics: [] };
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const zhPosts = getAllPosts("zh");
  const enPosts = getAllPosts("en");
  const latestPost = [...zhPosts, ...enPosts].map((post) => post.updated ?? post.date).sort().at(-1);
  const latestPostDate = latestPost ? new Date(latestPost) : undefined;
  const { symbols, topics } = callMeta();
  const latestCallAt = symbols.reduce((max, item) => Math.max(max, item.lastModified?.getTime() ?? 0), 0);
  const latestCallDate = latestCallAt ? new Date(latestCallAt) : undefined;
  const radarDate = radarUpdatedAt();

  const pageLastModified = (p: string): Date | undefined => {
    if (p === "" || p === "/writing" || p === "/topics") return latestPostDate;
    if (p === "/dashboard") return latestCallDate;
    if (p.startsWith("/radar")) return radarDate;
    return undefined;
  };

  const languages = (path: string) => ({
    zh: `${siteConfig.url}/zh${path}`,
    en: `${siteConfig.url}/en${path}`,
    "x-default": `${siteConfig.url}/zh${path}`,
  });

  const pageEntries: MetadataRoute.Sitemap = PAGES.flatMap((p) =>
    (["zh", "en"] as const).map((locale) => {
      const lastModified = pageLastModified(p);
      return {
        url: `${siteConfig.url}/${locale}${p}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: p === "" || p === "/radar" ? ("daily" as const) : ("weekly" as const),
        priority: p === "" ? 1 : p === "/dashboard" || p === "/radar" ? 0.9 : 0.7,
        alternates: { languages: languages(p) },
      };
    })
  );

  const radarEntries: MetadataRoute.Sitemap = radarSlugs().flatMap((slug) =>
    (["zh", "en"] as const).map((locale) => ({
      url: `${siteConfig.url}/${locale}/radar/narrative/${slug}`,
      ...(radarDate ? { lastModified: radarDate } : {}),
      changeFrequency: "hourly" as const,
      priority: 0.8,
      alternates: { languages: languages(`/radar/narrative/${slug}`) },
    }))
  );

  /* 每日简报是永久存档：单期页面此前不在 sitemap 里，属于收录缺口 */
  const briefEntries: MetadataRoute.Sitemap = briefDates().flatMap((date) =>
    (["zh", "en"] as const).map((locale) => ({
      url: `${siteConfig.url}/${locale}/radar/briefs/${date}`,
      lastModified: new Date(`${date}T08:00:00+08:00`),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      alternates: { languages: languages(`/radar/briefs/${date}`) },
    }))
  );

  const postEntries: MetadataRoute.Sitemap = [
    ...zhPosts.map((post) => ({
      url: `${siteConfig.url}/zh/writing/${post.slug}`,
      lastModified: new Date(post.updated ?? post.date),
      changeFrequency: "weekly" as const,
      priority: 0.8,
      alternates: { languages: { zh: `${siteConfig.url}/zh/writing/${post.slug}`, en: `${siteConfig.url}/en/writing/${post.slug}` } },
    })),
    ...enPosts.map((post) => ({
      url: `${siteConfig.url}/en/writing/${post.slug}`,
      lastModified: new Date(post.updated ?? post.date),
      changeFrequency: "weekly" as const,
      priority: 0.8,
      alternates: { languages: { zh: `${siteConfig.url}/zh/writing/${post.slug}`, en: `${siteConfig.url}/en/writing/${post.slug}` } },
    })),
  ];

  const tokenEntries: MetadataRoute.Sitemap = symbols.flatMap((item) =>
    (["zh", "en"] as const).map((locale) => ({
      url: `${siteConfig.url}/${locale}/token/${item.slug}`,
      ...(item.lastModified ? { lastModified: item.lastModified } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.6,
      alternates: { languages: languages(`/token/${item.slug}`) },
    }))
  );

  const topicEntries: MetadataRoute.Sitemap = topics.flatMap((item) =>
    (["zh", "en"] as const).map((locale) => ({
      url: `${siteConfig.url}/${locale}/topics/${item.topic}`,
      ...(item.lastModified ? { lastModified: item.lastModified } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.6,
      alternates: { languages: languages(`/topics/${item.topic}`) },
    }))
  );

  return [...pageEntries, ...radarEntries, ...briefEntries, ...postEntries, ...tokenEntries, ...topicEntries];
}
