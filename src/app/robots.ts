/**
 * robots.ts —— 自动生成 robots.txt（Next.js 约定式文件）
 * 显式欢迎主流 AI 爬虫：本站是公开内容站，希望被 AI 检索系统正确抓取与引用。
 */

import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/siteConfig";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      {
        userAgent: ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"],
        allow: "/",
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
