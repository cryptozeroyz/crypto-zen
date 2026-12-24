/**
 * robots.ts —— 自动生成 robots.txt（Next.js 约定式文件）
 * 显式欢迎主流 AI 爬虫：本站是公开内容站，希望被 AI 检索系统正确抓取与引用。
 * 后台、API 与私人收藏页不开放抓取。
 */

import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/siteConfig";

/** 检索与引用类 AI 爬虫（回答引擎需要能抓到原文才能正确引用） */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "Amazonbot",
  "YouBot",
];

const DISALLOW = ["/admin", "/api", "/bookmarks"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: DISALLOW },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
