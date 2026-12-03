/**
 * social/adapters.ts —— 数据源适配器集合（V0.3 S1/S2）
 * mock（测试）/ Hacker News（Algolia 官方镜像，免 Key）/ GitHub（Token）/ RSS（管理员白名单）/ Bluesky（App Password，缺凭证静默）。
 * 每个源只负责"拉取原始条目"，命中判定/脱敏/去重/入库全在统一管线（index.ts）。
 */

import { z } from "zod";
import { sanitizeText } from "../schema";
import type { CollectContext, RawMention, SocialSourceAdapter } from "./types";

const TIMEOUT = 15_000;

async function fetchJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url.slice(0, 80)}`);
  return res.json();
}

/* ---------------- Mock（测试与管线联调） ---------------- */

export function makeMockAdapter(fixtures: RawMention[]): SocialSourceAdapter {
  return {
    platform: "mock",
    ready: () => process.env.SOCIAL_MOCK_ENABLED === "true",
    collect: async () => fixtures,
  };
}

/* ---------------- Hacker News（Algolia 官方镜像，免 Key） ---------------- */

const hnSchema = z.object({
  hits: z.array(
    z.object({
      objectID: z.string().max(40),
      title: z.string().max(500).nullable().catch(null),
      story_text: z.string().max(4000).nullable().catch(null),
      author: z.string().max(80).nullable().catch(null),
      created_at_i: z.number().int(),
    })
  ),
});

export const hackernewsAdapter: SocialSourceAdapter = {
  platform: "hackernews",
  ready: () => process.env.SOCIAL_HN_ENABLED !== "false",
  async collect(ctx: CollectContext): Promise<RawMention[]> {
    /* 每叙事取第一个关键词做一次搜索（30 分钟一轮 × ~27 叙事 ≈ 1300 次/天，远低于限额） */
    const out: RawMention[] = [];
    const seen = new Set<string>();
    for (const rule of ctx.rules) {
      const q = rule.keywords[0] ?? rule.aliases[0];
      if (!q || q.length < 3) continue;
      try {
        const json = hnSchema.parse(
          await fetchJson(
            `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=20`
          )
        );
        for (const h of json.hits) {
          if (h.created_at_i < ctx.now - 86400 * 2) continue; // 只看近 48h
          if (seen.has(h.objectID)) continue;
          seen.add(h.objectID);
          out.push({
            communityExternalId: "hn:global",
            externalId: h.objectID,
            authorRaw: h.author,
            text: `${h.title ?? ""} ${h.story_text ?? ""}`.slice(0, 2000),
            publishedAt: h.created_at_i,
          });
        }
      } catch {
        /* 单关键词失败不阻塞其他 */
      }
    }
    return out;
  },
};

/* ---------------- GitHub（公开仓库活跃度，Token 认证） ---------------- */

const ghRepoSchema = z.object({
  full_name: z.string().max(200),
  stargazers_count: z.number().int().nonnegative(),
  open_issues_count: z.number().int().nonnegative(),
  pushed_at: z.string().nullable().catch(null),
});

export const githubAdapter: SocialSourceAdapter = {
  platform: "github",
  ready: () => Boolean(process.env.GITHUB_TOKEN_SOCIAL),
  async collect(ctx: CollectContext): Promise<RawMention[]> {
    /* 仅跟踪规则里 projects 字段登记的仓库（owner/repo），产出"活跃度事件"型 mention */
    const repos = new Set<string>();
    for (const rule of ctx.rules) for (const p of rule.projects) if (/^[\w.-]+\/[\w.-]+$/.test(p)) repos.add(p);
    const out: RawMention[] = [];
    for (const repo of [...repos].slice(0, 30)) {
      try {
        const r = ghRepoSchema.parse(
          await fetchJson(`https://api.github.com/repos/${repo}`, {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN_SOCIAL}`,
            "X-GitHub-Api-Version": "2022-11-28",
          })
        );
        if (!r.pushed_at) continue;
        const pushedAt = Math.floor(new Date(r.pushed_at).getTime() / 1000);
        if (pushedAt < ctx.now - 86400) continue; // 24h 内无提交则今天不算活跃
        out.push({
          communityExternalId: repo,
          externalId: `${repo}:${pushedAt}`,
          authorRaw: null,
          text: `${r.full_name} stars:${r.stargazers_count} issues:${r.open_issues_count} recent push`,
          publishedAt: pushedAt,
        });
      } catch {
        /* 单仓库失败继续 */
      }
    }
    return out;
  },
};

/* ---------------- RSS（管理员白名单；SSRF 防护见 SECURITY §3） ---------------- */

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0|::1)/i;

export function isFeedUrlAllowed(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (PRIVATE_HOST.test(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

/** 轻量 RSS/Atom 解析：只取 item/entry 的 title/link/pubDate，禁用外部实体（不解析 DOCTYPE） */
export function parseRssItems(xml: string, max = 30): Array<{ id: string; title: string; publishedAt: number }> {
  if (/<!DOCTYPE/i.test(xml)) return []; // XXE 防护：带 DOCTYPE 的直接拒绝
  const items: Array<{ id: string; title: string; publishedAt: number }> = [];
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
  for (const b of blocks.slice(0, max)) {
    const title = /<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\])?<\/title>/i.exec(b)?.[1]?.trim() ?? "";
    const link =
      /<link[^>]*href="([^"]+)"/i.exec(b)?.[1] ?? /<link[^>]*>([\s\S]*?)<\/link>/i.exec(b)?.[1]?.trim() ?? "";
    const dateStr =
      /<(pubDate|published|updated)[^>]*>([\s\S]*?)<\/\1>/i.exec(b)?.[2]?.trim() ?? "";
    const ts = Date.parse(dateStr);
    if (!title) continue;
    items.push({
      id: (link || `${title}-${dateStr}`).slice(0, 200),
      title: sanitizeText(title, 200),
      publishedAt: Number.isFinite(ts) ? Math.floor(ts / 1000) : Math.floor(Date.now() / 1000),
    });
  }
  return items;
}

export const rssAdapter: SocialSourceAdapter = {
  platform: "rss",
  ready: () => process.env.SOCIAL_RSS_ENABLED !== "false",
  async collect(ctx: CollectContext): Promise<RawMention[]> {
    const out: RawMention[] = [];
    for (const feedUrl of ctx.communities) {
      if (!isFeedUrlAllowed(feedUrl)) continue;
      try {
        const res = await fetch(feedUrl, { signal: AbortSignal.timeout(TIMEOUT), redirect: "error", cache: "no-store" });
        if (!res.ok) continue;
        const body = (await res.text()).slice(0, 2_000_000);
        for (const it of parseRssItems(body)) {
          if (it.publishedAt < ctx.now - 86400 * 3) continue;
          out.push({
            communityExternalId: feedUrl,
            externalId: it.id,
            authorRaw: null,
            text: it.title,
            publishedAt: it.publishedAt,
          });
        }
      } catch {
        /* 单源失败继续 */
      }
    }
    return out;
  },
};

/* ---------------- Bluesky（App Password；缺凭证安静跳过） ---------------- */

let bskyToken: { jwt: string; at: number } | null = null;

async function bskyLogin(): Promise<string> {
  if (bskyToken && Date.now() - bskyToken.at < 50 * 60_000) return bskyToken.jwt;
  const res = await fetch("https://bsky.social/xrpc/com.atproto.server.createSession", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: process.env.BSKY_HANDLE,
      password: process.env.BSKY_APP_PASSWORD,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`Bluesky login HTTP ${res.status}`);
  const j = (await res.json()) as { accessJwt?: string };
  if (!j.accessJwt) throw new Error("Bluesky login 无 token");
  bskyToken = { jwt: j.accessJwt, at: Date.now() };
  return j.accessJwt;
}

const bskySchema = z.object({
  posts: z.array(
    z.object({
      uri: z.string().max(300),
      author: z.object({ handle: z.string().max(100) }),
      record: z.object({ text: z.string().max(4000).catch(""), createdAt: z.string() }),
    })
  ),
});

export const blueskyAdapter: SocialSourceAdapter = {
  platform: "bluesky",
  ready: () => Boolean(process.env.BSKY_HANDLE && process.env.BSKY_APP_PASSWORD),
  async collect(ctx: CollectContext): Promise<RawMention[]> {
    const jwt = await bskyLogin();
    const out: RawMention[] = [];
    const seen = new Set<string>();
    for (const rule of ctx.rules) {
      const q = rule.keywords[0] ?? rule.aliases[0];
      if (!q || q.length < 3) continue;
      try {
        const json = bskySchema.parse(
          await fetchJson(
            `https://bsky.social/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(q)}&limit=25&sort=latest`,
            { Authorization: `Bearer ${jwt}` }
          )
        );
        for (const p of json.posts) {
          if (seen.has(p.uri)) continue;
          seen.add(p.uri);
          const ts = Math.floor(new Date(p.record.createdAt).getTime() / 1000);
          if (!Number.isFinite(ts) || ts < ctx.now - 86400 * 2) continue;
          out.push({
            communityExternalId: "bsky:search",
            externalId: p.uri,
            authorRaw: p.author.handle,
            text: p.record.text.slice(0, 2000),
            publishedAt: ts,
          });
        }
      } catch {
        /* 单关键词失败继续 */
      }
    }
    return out;
  },
};
