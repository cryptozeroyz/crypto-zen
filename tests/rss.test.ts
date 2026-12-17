import { describe, expect, it } from "vitest";
import { GET } from "@/app/rss.xml/route";
import { getAllPosts } from "@/lib/posts";

describe("RSS feed", () => {
  it("returns a valid RSS channel with existing research links", async () => {
    const response = await GET();
    const xml = await response.text();
    const first = getAllPosts("zh")[0];
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/rss+xml");
    expect(xml).toContain("<rss version=\"2.0\">");
    expect(xml).toContain("<channel>");
    expect(xml).toContain(`${"https://cryptozen.fun"}/zh/writing/${first.slug}`);
    expect(xml).toContain("<language>zh-CN</language>");
  });
});
