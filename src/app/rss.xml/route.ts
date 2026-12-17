import { getAllPosts } from "@/lib/posts";
import { siteConfig } from "@/lib/siteConfig";

export const revalidate = 3600;

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character] as string);
}

export function GET() {
  const posts = getAllPosts("zh").slice(0, 30);
  const items = posts.map((post) => `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${siteConfig.url}/zh/writing/${post.slug}</link>
      <guid isPermaLink="true">${siteConfig.url}/zh/writing/${post.slug}</guid>
      <pubDate>${new Date(`${post.date}T00:00:00+08:00`).toUTCString()}</pubDate>
      <description>${escapeXml(post.excerpt)}</description>
      <category>${escapeXml(post.category)}</category>
    </item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>CryptoZen · 我的 Memecoin 研究日志</title>
    <link>${siteConfig.url}/zh</link>
    <description>CryptoZen 的个人研究、链上分析、写作与复盘。</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    ${items}
  </channel>
</rss>`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
