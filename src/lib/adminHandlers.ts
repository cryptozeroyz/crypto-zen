/**
 * adminHandlers.ts —— 后台 API 的全部业务逻辑
 *
 * 为什么集中到一个文件：Vercel Hobby 套餐限制每个部署最多 12 个
 * Serverless Function。把 7 个 admin API 路由合并为一个 catch-all
 * 函数（/api/admin/[...path]），客户端请求路径保持不变。
 */

import { NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import {
  verifySessionToken,
  COOKIE_NAME,
  getAdminPassword,
  createSessionToken,
  SESSION_MS,
  assertSecretConfigured,
} from "@/lib/auth";
import {
  clientIp,
  loginAllowed,
  recordLoginFail,
  clearLoginFails,
} from "@/lib/loginRateLimit";
import {
  listRawPosts,
  saveRawPost,
  deleteRawPost,
  readTextFile,
  saveTextFile,
  saveUpload,
  POSTS_DIR,
  POSTS_EN_DIR,
  WATCHLIST_PATH,
  LINKS_PATH,
} from "@/lib/storage";
import { parseMarkdown, isValidSlug } from "@/lib/frontmatter";
import { translateMarkdown } from "@/lib/translate";
import { fetchCoinData } from "@/lib/watchlist";
import { fetchGeckoSpark } from "@/lib/gecko";
import { fetchPostCallExtremes } from "@/lib/calls-extremes";
import { aiConfigured, chatCompletion } from "@/lib/ai";
import { normalizeAddress } from "@/lib/radar/schema";

function isAuthed(): boolean {
  return verifySessionToken(cookies().get(COOKIE_NAME)?.value);
}

function unauthorized() {
  return NextResponse.json({ ok: false, message: "未登录" }, { status: 401 });
}

function badRequest(message: string) {
  return NextResponse.json({ ok: false, message }, { status: 400 });
}

/* ---------------- 登录 / 退出 ---------------- */

export async function loginPOST(req: Request) {
  /* 1. 登录限流：同 IP 10 分钟内失败 5 次锁定 10 分钟 */
  const ip = clientIp(req);
  const gate = loginAllowed(ip);
  if (!gate.ok) {
    return NextResponse.json(
      { ok: false, message: `尝试次数过多，请 ${Math.ceil(gate.retryAfterSec / 60)} 分钟后再试` },
      { status: 429, headers: { "Retry-After": String(gate.retryAfterSec) } }
    );
  }

  /* 2. 读取密码 */
  let password = "";
  try {
    const body = await req.json();
    password = String(body.password ?? "");
  } catch {
    /* 按密码错误处理 */
  }

  /* 3. 环境变量自检（生产环境缺失 ADMIN_PASSWORD/SECRET 时 fail-closed） */
  let expected: string;
  try {
    expected = getAdminPassword();
    assertSecretConfigured();
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: e instanceof Error ? e.message : "认证配置错误" },
      { status: 500 }
    );
  }

  /* 4. 恒定时间比较，防时序侧信道 */
  const a = Buffer.from(String(password));
  const b = Buffer.from(expected);
  const match =
    a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!password || !match) {
    const locked = recordLoginFail(ip);
    return NextResponse.json(
      {
        ok: false,
        message: locked > 0 ? `尝试次数过多，已锁定 10 分钟` : "密码不正确",
      },
      { status: 401, headers: locked > 0 ? { "Retry-After": String(locked) } : undefined }
    );
  }

  clearLoginFails(ip);

  /* 5. 写会话 Cookie：HTTPS 下加 Secure（Caddy/Vercel 都会传 X-Forwarded-Proto） */
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" ||
    new URL(req.url).protocol === "https:";
  cookies().set(COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: Math.floor(SESSION_MS / 1000),
  });

  return NextResponse.json({ ok: true });
}

export async function logoutPOST(req: Request) {
  /* 退出也需是已登录状态（防CSRF构造请求清cookie的语义混乱；无会话直接 401） */
  if (!isAuthed()) return unauthorized();
  /* Secure 属性与登录时一致，确保浏览器能精确删除 */
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" ||
    new URL(req.url).protocol === "https:";
  cookies().set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  return NextResponse.json({ ok: true });
}

/* ---------------- 文章 CRUD ---------------- */

export async function postsGET() {
  if (!isAuthed()) return unauthorized();

  const files = await listRawPosts(POSTS_DIR);
  const posts = files
    .map((f) => ({ slug: f.slug, ...parseMarkdown(f.content).fields }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return NextResponse.json({ ok: true, posts });
}

export async function postsPOST(req: Request) {
  if (!isAuthed()) return unauthorized();

  let slug = "";
  let markdown = "";
  try {
    const body = await req.json();
    slug = String(body.slug ?? "").trim();
    markdown = String(body.markdown ?? "");
  } catch {
    /* 下方统一校验 */
  }

  if (!isValidSlug(slug)) {
    return badRequest("slug 只能包含小写字母、数字和连字符");
  }
  if (!markdown.trim()) return badRequest("内容不能为空");

  const existing = await listRawPosts(POSTS_DIR);
  if (existing.some((f) => f.slug === slug)) {
    return NextResponse.json(
      { ok: false, message: "该 slug 已存在，请换一个" },
      { status: 409 }
    );
  }

  try {
    await saveRawPost(POSTS_DIR, slug, markdown);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

export async function postPUT(slug: string, req: Request) {
  if (!isAuthed()) return unauthorized();
  if (!isValidSlug(slug)) return badRequest("slug 非法");

  let markdown = "";
  try {
    const body = await req.json();
    markdown = String(body.markdown ?? "");
  } catch {
    /* 下方统一校验 */
  }
  if (!markdown.trim()) return badRequest("内容不能为空");

  const existing = await listRawPosts(POSTS_DIR);
  if (!existing.some((f) => f.slug === slug)) {
    return NextResponse.json({ ok: false, message: "文章不存在" }, { status: 404 });
  }

  try {
    await saveRawPost(POSTS_DIR, slug, markdown);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

export async function postDELETE(slug: string) {
  if (!isAuthed()) return unauthorized();
  if (!isValidSlug(slug)) return badRequest("slug 非法");

  try {
    await deleteRawPost(POSTS_DIR, slug);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `删除失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

/* ---------------- 自动翻译 ---------------- */

export async function translatePOST(req: Request) {
  if (!isAuthed()) return unauthorized();

  let slug = "";
  let preview = false;
  try {
    const body = await req.json();
    slug = String(body.slug ?? "").trim();
    preview = body.preview === true;
  } catch {
    /* 下方统一校验 */
  }
  if (!isValidSlug(slug)) return badRequest("slug 非法");

  const zhPosts = await listRawPosts(POSTS_DIR);
  const source = zhPosts.find((f) => f.slug === slug);
  if (!source) {
    return NextResponse.json({ ok: false, message: "中文原文不存在" }, { status: 404 });
  }

  /* 1. 翻译：失败只影响译文，不写仓库 */
  const t0 = Date.now();
  let enMarkdown: string;
  try {
    enMarkdown = await translateMarkdown(source.content);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    /* 落日志：翻译失败此前只在浏览器里可见，服务端无痕，下次排查无从下手 */
    console.error(
      `[translate] ${slug} 翻译失败（${((Date.now() - t0) / 1000).toFixed(1)}s）：${msg}`
    );
    return NextResponse.json({ ok: false, message: `翻译失败：${msg}` }, { status: 500 });
  }
  console.log(`[translate] ${slug} 翻译完成（${((Date.now() - t0) / 1000).toFixed(1)}s）`);

  /* 2. 预览模式（preview:true）：只返回译文，不写仓库。用于批量补齐与人工校对 */
  if (preview) {
    return NextResponse.json({ ok: true, markdown: enMarkdown });
  }

  /* 3. 写入英文版：与翻译分开报错，便于区分「AI 失败」和「token/权限导致写不进去」 */
  try {
    await saveRawPost(POSTS_EN_DIR, slug, enMarkdown);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        message: `英文版已翻译完成，但写入 ${POSTS_EN_DIR} 失败：${e instanceof Error ? e.message : e}`,
      },
      { status: 500 }
    );
  }
}

/* ---------------- 图片上传 ---------------- */

const ALLOWED_UPLOAD: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};
const MAX_UPLOAD = 5 * 1024 * 1024;

export async function uploadPOST(req: Request) {
  if (!isAuthed()) return unauthorized();

  let buffer: Buffer | null = null;
  let ext = "";
  const contentType = req.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("application/json")) {
      // base64 上传（Word 导入内嵌图片等场景）
      const body = await req.json();
      const dataBase64 = String(body.dataBase64 ?? "");
      const mime = String(body.contentType ?? "image/png");
      ext = ALLOWED_UPLOAD[mime] ?? ".png";
      buffer = Buffer.from(dataBase64, "base64");
    } else {
      // multipart 表单上传（编辑器/封面的文件选择）
      const form = await req.formData();
      const f = form.get("file");
      if (!(f instanceof File)) throw new Error("缺少文件");
      ext = ALLOWED_UPLOAD[f.type] ?? "";
      if (!ext) return badRequest("仅支持 PNG / JPG / WebP / GIF / SVG 图片");
      buffer = Buffer.from(await f.arrayBuffer());
    }
  } catch {
    return badRequest("缺少文件或格式不正确");
  }

  if (!buffer || buffer.length === 0) return badRequest("文件内容为空");
  if (buffer.length > MAX_UPLOAD) return badRequest("图片不能超过 5MB");

  const filename = `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}${ext}`;

  try {
    const url = await saveUpload(filename, buffer);
    return NextResponse.json({ ok: true, url });
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `上传失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
}

/* ---------------- 关注列表（投研成绩单） ---------------- */

const WHY_TAGS_PATH = "content/why-tags.json";

interface WatchCoinEntry {
  chain?: string;
  address: string; // 兼容读取：v1 数据可能只有 ca
  ca?: string;
  symbol?: string;
  name?: string;
  dex?: string;
  pairAddress?: string;
  pairLiquidity?: number;
  pairVolume24h?: number;
  status?: "watching" | "holding" | "exited";
  why?: string[];
  comment: string;
  addedAt: string;
  holding?: boolean; // v1 遗留，读取时映射 status
  followPrice?: number;
  followMcap?: number;
  holdAmount?: number;
  avgCost?: number;
  image?: string;
  /** 研究档案 */
  profile?: { narrative?: string; risks?: string; catalysts?: string; invalidate?: string };
  events?: Array<{
    type: string;
    date: string;
    price?: number;
    note: string;
    why?: string[];
  }>;
}

type WatchStatusV = "watching" | "holding" | "exited";
type EventTypeV =
  | "follow"
  | "open_position"
  | "add"
  | "reduce"
  | "close_position"
  | "unfollow";

const EVENT_STATUS: Record<EventTypeV, WatchStatusV> = {
  follow: "watching",
  open_position: "holding",
  add: "holding",
  reduce: "holding",
  close_position: "watching",
  unfollow: "exited",
};

async function readWatchlist(): Promise<WatchCoinEntry[]> {
  const raw = await readTextFile(WATCHLIST_PATH);
  if (!raw) return [];
  try {
    const json = JSON.parse(raw);
    return Array.isArray(json) ? json : [];
  } catch {
    return [];
  }
}

async function writeWatchlist(list: WatchCoinEntry[]): Promise<void> {
  await saveTextFile(WATCHLIST_PATH, JSON.stringify(list, null, 2) + "\n");
}

async function readTags() {
  const raw = await readTextFile(WHY_TAGS_PATH);
  if (!raw) return [];
  try {
    const json = JSON.parse(raw);
    return Array.isArray(json) ? json : [];
  } catch {
    return [];
  }
}

function isValidCa(ca: string): boolean {
  return /^[A-Za-z0-9]{8,80}$/.test(ca);
}

export async function watchlistGET() {
  if (!isAuthed()) return unauthorized();
  return NextResponse.json({ ok: true, coins: await readWatchlist(), tags: await readTags() });
}

/** 保存标签体系（整体覆盖） */
export async function tagsPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const tags = Array.isArray(body.tags) ? body.tags : [];
    const clean = tags
      .filter((t: { id?: string }) => t && typeof t.id === "string" && /^[a-z0-9_]{2,20}$/.test(t.id))
      .map((t: { id: string; zh?: string; en?: string }) => ({
        id: t.id,
        zh: String(t.zh ?? t.id),
        en: String(t.en ?? t.zh ?? t.id),
      }));
    if (clean.length === 0) return badRequest("至少保留一个标签");
    await saveTextFile(WHY_TAGS_PATH, JSON.stringify(clean, null, 2) + "\n");
    return NextResponse.json({ ok: true });
  } catch {
    return badRequest("格式不正确");
  }
}

/**
 * 追加投研时间线事件：行为 + 理由（不记数量）。
 * 自动携带当时价格（抓不到则留空），并按事件类型更新 status。
 */
export async function watchlistEventPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  let ca = "";
  let type = "";
  let note = "";
  let date = "";
  try {
    const body = await req.json();
    ca = String(body.ca ?? "").trim();
    type = String(body.type ?? "").trim();
    note = String(body.note ?? "").trim().slice(0, 500);
    date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? ""))
      ? String(body.date)
      : new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  } catch {
    /* 下方统一校验 */
  }
  if (!isValidCa(ca)) return badRequest("合约地址格式不正确");
  if (!(type in EVENT_STATUS)) return badRequest("未知事件类型");

  const list = await readWatchlist();
  const coin = list.find((c) => (c.address ?? c.ca ?? "").toLowerCase() === ca.toLowerCase());
  if (!coin) return badRequest("该代币不在关注列表");

  let price: number | undefined;
  try {
    const d = await fetchCoinData(coin.address ?? coin.ca!);
    if (d?.priceUsd) price = d.priceUsd;
  } catch {
    /* 价格缺失不阻塞记录 */
  }

  coin.events = Array.isArray(coin.events) ? coin.events : [];
  coin.events.push({ type, date, price, note });
  coin.status = EVENT_STATUS[type as EventTypeV];
  if (type === "unfollow" && note) coin.comment = coin.comment; // 不动原论点

  try {
    await writeWatchlist(list);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

export async function watchlistPOST(req: Request) {
  if (!isAuthed()) return unauthorized();

  let ca = "";
  let comment = "";
  let holding = false;
  let why: string[] = [];
  let holdAmount: number | undefined;
  let avgCost: number | undefined;
  let pairAddress: string | null | undefined;
  let image: string | null | undefined;
  let profile: WatchCoinEntry["profile"];
  try {
    const body = await req.json();
    ca = String(body.ca ?? "").trim();
    comment = String(body.comment ?? "").trim();
    holding = body.holding === true;
    why = Array.isArray(body.why) ? body.why.map(String).slice(0, 6) : [];
    const parseNum = (v: unknown): number | undefined | null => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };
    const amt = parseNum(body.holdAmount);
    const cost = parseNum(body.avgCost);
    if (amt !== undefined) holdAmount = amt === null ? undefined : amt;
    if (cost !== undefined) avgCost = cost === null ? undefined : cost;
    pairAddress =
      body.pairAddress === undefined ? undefined : body.pairAddress === null ? null : String(body.pairAddress);
    if (typeof body.image === "string") image = body.image.trim().slice(0, 200) || null;
    if (body.profile && typeof body.profile === "object") {
      const p = body.profile as Record<string, unknown>;
      profile = {
        narrative: String(p.narrative ?? "").trim().slice(0, 800) || undefined,
        risks: String(p.risks ?? "").trim().slice(0, 800) || undefined,
        catalysts: String(p.catalysts ?? "").trim().slice(0, 800) || undefined,
        invalidate: String(p.invalidate ?? "").trim().slice(0, 800) || undefined,
      };
    }
  } catch {
    /* 下方统一校验 */
  }

  if (!isValidCa(ca)) return badRequest("合约地址（CA）格式不正确");

  const list = await readWatchlist();
  const existing = list.find(
    (c) => (c.address ?? c.ca ?? "").toLowerCase() === ca.toLowerCase()
  );
  if (existing) {
    // 更新评价、标签、持仓明细、交易对覆盖（关注时价格/市值永远保留，不重置）
    existing.comment = comment;
    existing.why = why;
    existing.holding = holding;
    existing.status = holding ? "holding" : existing.status === "exited" ? "exited" : "watching";
    if (holdAmount !== undefined) existing.holdAmount = holdAmount;
    if (avgCost !== undefined) existing.avgCost = avgCost;
    if (pairAddress !== undefined) existing.pairAddress = pairAddress ?? undefined;
    if (image !== undefined) existing.image = image ?? undefined;
    if (profile) existing.profile = profile;
    // 同步更新首条 follow 事件的标签与论点
    const evs = Array.isArray(existing.events) ? existing.events : [];
    if (evs.length > 0 && evs[0].type === "follow") {
      evs[0].why = why;
      evs[0].note = comment;
    }
    existing.events = evs;
    /* 兜底：历史数据缺关注基准时在下次编辑自动补录 */
    if (existing.followPrice === undefined) {
      try {
        const d = await fetchCoinData(ca);
        if (d) {
          existing.followPrice = d.priceUsd || undefined;
          existing.followMcap = d.marketCap ?? d.fdv;
        }
      } catch {
        /* 仍抓不到就下次再说 */
      }
    }
  } else {
    const entry: WatchCoinEntry = {
      address: ca,
      ca,
      status: holding ? "holding" : "watching",
      why,
      comment,
      addedAt: new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10),
      holding,
      events: [
        {
          type: "follow",
          date: new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10),
          note: comment,
          why,
        },
      ],
    };
    if (holdAmount !== undefined) entry.holdAmount = holdAmount;
    if (avgCost !== undefined) entry.avgCost = avgCost;
    if (image) entry.image = image;
    // 关注瞬间自动记录价格/市值 + 链/交易对信息，作为基准（失败不阻塞保存）
    try {
      const d = await fetchCoinData(ca);
      if (d) {
        entry.followPrice = d.priceUsd || undefined;
        entry.followMcap = d.marketCap ?? d.fdv;
        entry.chain = d.chainId;
        entry.symbol = d.symbol;
        entry.name = d.name;
        entry.dex = d.dexId;
        entry.pairAddress = d.pairAddress;
        entry.pairLiquidity = d.liquidity;
        entry.pairVolume24h = d.volume24h;
        entry.events![0].price = d.priceUsd || undefined;
      }
    } catch {
      /* 抓不到就留空，看板显示 — */
    }
    list.unshift(entry);
  }

  try {
    await writeWatchlist(list);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, updated: Boolean(existing) });
}

export async function watchlistDELETE(req: Request) {
  if (!isAuthed()) return unauthorized();

  let ca = "";
  try {
    const body = await req.json();
    ca = String(body.ca ?? "").trim();
  } catch {
    /* 下方统一校验 */
  }
  if (!ca) return badRequest("缺少 ca");

  const list = await readWatchlist();
  const next = list.filter((c) => (c.address ?? c.ca ?? "").toLowerCase() !== ca.toLowerCase());
  if (next.length === list.length) {
    return NextResponse.json({ ok: false, message: "未找到该代币" }, { status: 404 });
  }

  try {
    await writeWatchlist(next);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

/* ---------------- 链接收藏（好物推荐） ---------------- */

interface LinkEntry {
  title: string;
  url: string;
  type: "book" | "goods" | "tool" | "file";
  author?: string;
  comment: string;
  tags: string[];
  copyText?: string;
  fileUrl?: string;
  cover?: string;
  addedAt: string;
}

const LINK_TYPES = ["book", "goods", "tool", "file"] as const;

async function readLinks(): Promise<LinkEntry[]> {
  const raw = await readTextFile(LINKS_PATH);
  if (!raw) return [];
  try {
    const json = JSON.parse(raw);
    return Array.isArray(json) ? json : [];
  } catch {
    return [];
  }
}

async function writeLinks(list: LinkEntry[]): Promise<void> {
  await saveTextFile(LINKS_PATH, JSON.stringify(list, null, 2) + "\n");
}

function isValidUrl(url: string): boolean {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url) && url.length <= 500;
}

export async function linksGET() {
  if (!isAuthed()) return unauthorized();
  return NextResponse.json({ ok: true, links: await readLinks() });
}

export async function linksPOST(req: Request) {
  if (!isAuthed()) return unauthorized();

  let title = "";
  let url = "";
  let type: LinkEntry["type"] = "tool";
  let author = "";
  let comment = "";
  let tags: string[] = [];
  let copyText = "";
  let fileUrl = "";
  let cover = "";
  try {
    const body = await req.json();
    title = String(body.title ?? "").trim();
    url = String(body.url ?? "").trim();
    type = LINK_TYPES.includes(body.type) ? (body.type as LinkEntry["type"]) : "tool";
    author = String(body.author ?? "").trim();
    comment = String(body.comment ?? "").trim();
    tags = Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : [];
    copyText = String(body.copyText ?? "").trim();
    fileUrl = String(body.fileUrl ?? "").trim();
    cover = String(body.cover ?? "").trim();
  } catch {
    /* 下方统一校验 */
  }

  if (!title) return badRequest("请填写名称");
  if (!isValidUrl(url)) return badRequest("链接格式不正确（需以 http(s):// 开头）");
  if (type === "file" && !copyText && !fileUrl) {
    return badRequest("资料类条目请至少填写可复制文本或上传文件");
  }

  const list = await readLinks();
  const existing = list.find((l) => l.url === url);
  if (existing) {
    // 同 URL 视为更新
    Object.assign(existing, {
      title,
      type,
      author: author || undefined,
      comment,
      tags,
      copyText: copyText || undefined,
      fileUrl: fileUrl || undefined,
      cover: cover || undefined,
    });
  } else {
    list.unshift({
      title,
      url,
      type,
      author: author || undefined,
      comment,
      tags,
      copyText: copyText || undefined,
      fileUrl: fileUrl || undefined,
      cover: cover || undefined,
      addedAt: new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10),
    });
  }

  try {
    await writeLinks(list);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, updated: Boolean(existing) });
}

export async function linksDELETE(req: Request) {
  if (!isAuthed()) return unauthorized();

  let url = "";
  try {
    const body = await req.json();
    url = String(body.url ?? "").trim();
  } catch {
    /* 下方统一校验 */
  }
  if (!url) return badRequest("缺少 url");

  const list = await readLinks();
  const next = list.filter((l) => l.url !== url);
  if (next.length === list.length) {
    return NextResponse.json({ ok: false, message: "未找到该链接" }, { status: 404 });
  }

  try {
    await writeLinks(next);
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `保存失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

/* ---------------- 研究日志（Research Journal） ---------------- */

const JOURNAL_PATH = "content/journal.json";

async function readJournal(): Promise<
  Array<Record<string, unknown> & { id: string }>
> {
  const raw = await readTextFile(JOURNAL_PATH);
  if (!raw) return [];
  try {
    const json = JSON.parse(raw);
    return Array.isArray(json) ? json : [];
  } catch {
    return [];
  }
}

export async function journalGET() {
  if (!isAuthed()) return unauthorized();
  return NextResponse.json({ ok: true, entries: await readJournal() });
}

export async function journalPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? ""))
      ? String(body.date)
      : new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    const entry = {
      id: id || `j-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      tokens: (Array.isArray(body.tokens) ? body.tokens : [])
        .map(String)
        .map((s: string) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      tags: (Array.isArray(body.tags) ? body.tags : [])
        .map(String)
        .map((s: string) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      title: String(body.title ?? "").trim().slice(0, 120),
      body: String(body.body ?? "").trim(),
      thesis: String(body.thesis ?? "").trim().slice(0, 500) || undefined,
      risks: String(body.risks ?? "").trim().slice(0, 500) || undefined,
    };
    if (!entry.body && !entry.title) return badRequest("正文或标题至少填一项");
    const list = await readJournal();
    const now = new Date().toISOString();
    const existing = list.find((j) => j.id === entry.id);
    if (existing) {
      Object.assign(existing, entry, { updatedAt: now });
    } else {
      list.unshift({ ...entry, createdAt: now, updatedAt: now });
    }
    await saveTextFile(JOURNAL_PATH, JSON.stringify(list, null, 2) + "\n");
    return NextResponse.json({ ok: true, id: entry.id });
  } catch {
    return badRequest("格式不正确");
  }
}

export async function journalDELETE(req: Request) {
  if (!isAuthed()) return unauthorized();
  let id = "";
  try {
    id = String((await req.json()).id ?? "").trim();
  } catch {
    /* 下方校验 */
  }
  if (!id) return badRequest("缺少 id");
  const list = await readJournal();
  const next = list.filter((j) => j.id !== id);
  if (next.length === list.length)
    return NextResponse.json({ ok: false, message: "未找到该记录" }, { status: 404 });
  await saveTextFile(JOURNAL_PATH, JSON.stringify(next, null, 2) + "\n");
  return NextResponse.json({ ok: true });
}

/* ---------------- AI 快速研报 ---------------- */

export async function aiReportPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  let ca = "";
  try {
    ca = String((await req.json()).ca ?? "").trim();
  } catch { /* 校验 */ }
  if (!isValidCa(ca)) return badRequest("CA 格式不正确");

  const data = await fetchCoinData(ca).catch(() => null);
  if (!data) return badRequest("抓不到该代币的行情数据，无法生成研报");

  const spark = await fetchGeckoSpark(data.chainId, data.pairAddress).catch(() => null);
  const chg7d = spark && spark.length >= 2 ? ((spark[spark.length - 1] / spark[0] - 1) * 100).toFixed(1) : "—";
  const date = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  const models: string[] = [];

  const dataBlock = `代币：${data.name}（$${data.symbol}）\n链/交易对：${data.chainId} / ${data.dexId}\n价格：$${data.priceUsd}｜24H涨跌：${data.change24h}%｜近7日：${chg7d}%\n市值：${data.marketCap ?? data.fdv ?? "未知"}｜流动性：${data.liquidity ?? "未知"}｜24H成交量：${data.volume24h ?? "未知"}\nDexScreener：${data.url}`;

  /* 阶段一：Grok 采集 X 叙事素材（未配置则跳过） */
  let narrative = "";
  if (process.env.GROK_API_KEY) {
    try {
      const gres = await fetch((process.env.GROK_BASE_URL || "https://api.xai.com/v1") + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROK_API_KEY}` },
        body: JSON.stringify({
          model: process.env.GROK_MODEL || "grok-3",
          max_tokens: 2000,
          temperature: 0.4,
          messages: [{ role: "user", content: `搜索 X（Twitter）上关于 ${data.name}（$${data.symbol}，${data.chainId} 链，合约 ${ca}）的讨论。输出中文要点清单（不要成文）：1) 主流叙事/梗是什么 2) 哪些 KOL 在讨论（给账号名）3) 社区情绪（狂热/质疑/撕裂）4) 主要争议点与质疑 5) 相关事件时间线。若讨论极少，直说"讨论极少"。` }],
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (gres.ok) {
        const gj = await gres.json();
        narrative = gj?.choices?.[0]?.message?.content ?? "";
        if (narrative) models.push("grok");
      }
    } catch { /* Grok 失败则仅用链上数据 */ }
  }

  const preamble = narrative
    ? `> ⚠️ 本文由 Grok（X 实时数据）+ AI 双模型基于公开信息自动生成（${date}），叙事部分来自社区讨论、未经证实；非投资建议，请自行 DYOR。\n\n`
    : `> ⚠️ 本文由 AI 基于公开链上数据自动生成（${date}），仅供快速了解，非投资建议；关键结论请自行 DYOR。\n\n`;

  /* 未配置 AI Key → 模板兜底 */
  if (!aiConfigured()) {
    const tpl = `> 📋 模板速览（未配置 AI Key，由规则引擎基于公开数据生成）。\n\n## ${data.name}（$${data.symbol}）快速速览\n\n${dataBlock.replace(/\n/g, "\n- ")}\n\n### 待验证清单\n- [ ] 合约权限（黑名单/增发/暂停交易）\n- [ ] Dev 钱包历史\n- [ ] 前 10 持仓集中度\n- [ ] 池子年龄与流动性撤出风险\n`;
    return NextResponse.json({ ok: true, markdown: preamble.replace(/AI 基于公开链上数据自动生成|Grok（X 实时数据）\+ AI 双模型基于公开信息自动生成/, "模板基于公开数据自动生成") + tpl, ai: false, models: [] });
  }

  const prompt = `你是一位专业的 Memecoin 研究员和社区分析师，擅长快速梳理代币基本面、叙事来源、链上数据和社区氛围。请根据以下信息，生成一份结构清晰、客观中立的研报。

【代币基本信息】
- 代币名称：${data.name}
- Ticker：$${data.symbol}
- 合约地址：${ca}
- 链：${data.chainId}
- 发射平台/交易对：${data.dexId}
- 数据快照：价格 $${data.priceUsd}｜24H 涨跌 ${data.change24h}%｜近 7 日 ${chg7d}%｜市值 ${data.marketCap ?? data.fdv ?? "暂无"}｜流动性 ${data.liquidity ?? "暂无"}｜24H 成交量 ${data.volume24h ?? "暂无"}
- DexScreener：${data.url}
${narrative ? `
【X 社区实时讨论素材（来自 Grok，未经证实）】
${narrative}
` : ""}
【分析要求】从以下维度深度分析，严格按结构输出：
1. **项目概述**（150字以内）：一句话核心叙事 / 发射背景与时间线 / 当前市场定位
2. **叙事与 Meme 来源**：叙事起源（梗图、事件、人物、文化符号）/ 与当前热门叙事的契合度 / 叙事强度与可持续性评估
3. **社区氛围与情绪分析**（重点）：X 讨论热度与多空观点分布 / 关键 KOL 态度与参与度 / TG/Discord 氛围（如有）/ 情绪变化趋势 / 代表性高赞讨论总结
4. **链上与市场数据观察**：持仓集中度与大户行为 / 交易活跃度与资金流向 / 流动性与发射状态 / 近期异常交易或关键地址动向
5. **风险与机会**：主要风险点 / 潜在催化剂 / 短期 vs 中期观察重点
6. **综合评估**：社区氛围评分（1-10 附理由）/ 叙事强度评分（1-10）/ 风险等级（低/中/高）/ 一句话总结

输出要求：标题分段清晰；保持客观，不吹捧不绝对化；突出社区真实氛围而非堆砌数据；材料中没有的信息如实写"暂无数据"，禁止编造；结尾必须加上：以上内容仅供参考，不构成任何投资建议，请自行 DYOR。`;

  try {
    const r = await chatCompletion({
      temperature: 0.3,
      messages: [{ role: "user", content: prompt }],
    });
    models.push("deeptime");
    return NextResponse.json({ ok: true, markdown: preamble + r.content, ai: true, models });
  } catch (e) {
    return NextResponse.json({ ok: false, message: `AI 生成失败：${e instanceof Error ? e.message : e}` }, { status: 502 });
  }
}


/* ---------- Track Record 写入辅助 ---------- */

/** 客户端可能把空可选字段序列化为 null；Zod optional 只认 undefined，统一剥离 */
function stripNulls<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (v === null ? undefined : v))
  );
}

/** 把 ZodError 翻成可读中文（最多 3 条） */
function schemaMessage(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) {
    const issues = (e as { issues: Array<{ path: PropertyKey[]; message: string }> }).issues;
    return issues
      .slice(0, 3)
      .map((i) => `${i.path.join(".") || "(根)"}：${i.message}`)
      .join("；");
  }
  return e instanceof Error ? e.message : "校验失败";
}

/* ==================== Track Record（calls）管理 ==================== */

import {
  readCallRecords,
  saveCallRecords,
  createCall,
  appendUpdate,
  closeCall,
  applySetTranslations,
  updateCallDisclosure,
  updateCallStance,
  ImmutableCallError,
  DuplicateCallError,
  CallNotFoundError,
  CallAlreadyClosedError,
} from "@/lib/calls-store";
import { CallSchema, UpdateSchema, type Outcome, type TranslationPatch } from "@/lib/calls";
import {
  translateCallFields,
  translateUpdateContent,
  translateLessons,
  translateRecord,
  recordSourceFields,
} from "@/lib/calls-translate";

/**
 * 英文生成是尽力而为：失败/超时一律跳过并落日志，绝不阻塞判断落库。
 * （英文与判断同批写入 → 一次提交、一次部署；跳过则事后用「重新生成英文」补。）
 */
async function tryTranslate<T>(
  label: string,
  work: () => Promise<T>
): Promise<{ value: T | null; error: string | null }> {
  const t0 = Date.now();
  try {
    const value = await work();
    console.log(
      `[calls-en] ${label} 英文生成完成（${((Date.now() - t0) / 1000).toFixed(1)}s）`
    );
    return { value, error: null };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(
      `[calls-en] ${label} 英文生成失败（${((Date.now() - t0) / 1000).toFixed(1)}s）：${msg}`
    );
    return { value: null, error: msg };
  }
}

/** GET /api/admin/calls —— 判断记录列表（录入界面用） */
export async function callsGET() {
  if (!isAuthed()) return unauthorized();
  return NextResponse.json({ ok: true, records: await readCallRecords() });
}

/** POST /api/admin/calls —— 新建判断（schema 校验 + 不可变性由数据层保证） */
export async function callsPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const call = CallSchema.parse(stripNulls(body.call ?? body));
    /* 英文先于落库生成，与判断同批写入；超时/失败则跳过，判断照常发布 */
    const en = await tryTranslate(`新建判断 ${call.id}`, () => translateCallFields(call));
    const finalCall = en.value ? { ...call, ...en.value.patch } : call;
    await createCall(finalCall);
    return NextResponse.json({
      ok: true,
      id: call.id,
      translated: Boolean(en.value && Object.keys(en.value.patch).length > 0),
      translateError: en.error ?? undefined,
      translateMissing: en.value?.missing ?? [],
    });
  } catch (e) {
    if (e instanceof DuplicateCallError)
      return NextResponse.json({ ok: false, message: e.message }, { status: 409 });
    if (e instanceof ImmutableCallError)
      return NextResponse.json({ ok: false, message: e.message }, { status: 409 });
    return NextResponse.json(
      { ok: false, message: `校验失败：${schemaMessage(e)}` },
      { status: 400 }
    );
  }
}

/** POST /api/admin/calls/update —— 追加 Update（只追加；关闭后拒绝） */
export async function callsUpdatePOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const update = UpdateSchema.parse(stripNulls(body.update ?? body));
    /* 先查存在性/是否已复盘，避免为必然失败的写入白等一次翻译 */
    const current = await readCallRecords();
    const record = current.find((r) => r.call.id === update.callId);
    if (!record) throw new CallNotFoundError(update.callId);
    if (record.outcome) throw new CallAlreadyClosedError(update.callId);
    const en = await tryTranslate(`更新 ${update.callId}`, () => translateUpdateContent(update));
    await appendUpdate(en.value ? { ...update, ...en.value } : update);
    return NextResponse.json({
      ok: true,
      translated: Boolean(en.value?.contentEn),
      translateError: en.error ?? undefined,
    });
  } catch (e) {
    if (e instanceof CallNotFoundError || e instanceof CallAlreadyClosedError)
      return NextResponse.json({ ok: false, message: e.message }, { status: 409 });
    return NextResponse.json(
      { ok: false, message: `校验失败：${schemaMessage(e)}` },
      { status: 400 }
    );
  }
}

/**
 * POST /api/admin/calls/close —— 复盘关闭
 * returnAtClose 由数据层计算，不可手填；
 * 判断后最高/最低市值与最大回撤由服务端按 K 线重算（口径见 calls-extremes.ts），
 * K 线不可用时保留表单填写的高低点，最大回撤留空（null）而不是 0。
 */
export async function callsClosePOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const { returnAtClose: _omit, maxDrawdown: _omitDd, ...rest } = stripNulls(body.outcome ?? body) as Partial<Outcome> & {
      callId: string;
    };
    if (!rest.callId) throw new Error("缺少 callId");
    /* 先查存在性/是否已复盘，避免为必然失败的写入白等一次翻译 */
    const current = await readCallRecords();
    const record = current.find((r) => r.call.id === rest.callId);
    if (!record) throw new CallNotFoundError(rest.callId);
    if (record.outcome) throw new CallAlreadyClosedError(rest.callId);
    const extremes = await fetchPostCallExtremes(
      record.call,
      String(rest.closedAt ?? ""),
      Number(rest.priceAtClose) || undefined
    );
    const input = {
      ...(rest as Omit<Outcome, "returnAtClose" | "maxDrawdown">),
      ...(extremes
        ? {
            maxMcapAfterCall: extremes.maxMcapAfterCall,
            minMcapAfterCall: extremes.minMcapAfterCall,
            maxDrawdown: extremes.maxDrawdown,
          }
        : { maxDrawdown: null }),
    } as Omit<Outcome, "returnAtClose">;
    const en = await tryTranslate(`复盘 ${input.callId}`, () => translateLessons(input.lessons));
    await closeCall(en.value ? { ...input, ...en.value } : input);
    return NextResponse.json({
      ok: true,
      translated: Boolean(en.value?.lessonsEn),
      translateError: en.error ?? undefined,
      market: extremes
        ? { source: "ohlcv", ...extremes }
        : { source: "none", maxDrawdown: null },
    });
  } catch (e) {
    if (e instanceof CallNotFoundError || e instanceof CallAlreadyClosedError)
      return NextResponse.json({ ok: false, message: e.message }, { status: 409 });
    return NextResponse.json(
      { ok: false, message: `校验失败：${schemaMessage(e)}` },
      { status: 400 }
    );
  }
}

/**
 * POST /api/admin/calls/extremes —— 按 K 线算判断后高低点与最大回撤（复盘表单「⚡ 从 K 线计算」用，不写库）
 * body: { id, closedAt? }；K 线不可用时返回 available:false，由人工填写高低点。
 */
export async function callsExtremesPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    if (!id) throw new Error("缺少 id");
    const records = await readCallRecords();
    const record = records.find((r) => r.call.id === id);
    if (!record) return NextResponse.json({ ok: false, message: "判断不存在" }, { status: 404 });
    const closedAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(body.closedAt ?? ""))
      ? String(body.closedAt)
      : new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 16) + ":00";
    const extremes = await fetchPostCallExtremes(record.call, closedAt);
    if (!extremes) {
      return NextResponse.json({
        ok: true,
        available: false,
        closedAt,
        message: "K 线不可用（链未收录 / 池子无数据 / 窗口内无日线），请手填高低点；最大回撤将留空",
      });
    }
    return NextResponse.json({ ok: true, available: true, closedAt, ...extremes });
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `计算失败：${e instanceof Error ? e.message : e}` },
      { status: 400 }
    );
  }
}

/** POST /api/admin/calls/stance —— 更新立场（判断随行情修正；自动追加立场调整留痕） */
export async function callsStancePOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const stance = String(body.stance ?? "").trim();
    if (!id) throw new Error("缺少 id");
    const at = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(body.at ?? ""))
      ? String(body.at)
      : new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 16) + ":00";
    await updateCallStance(id, stance as Parameters<typeof updateCallStance>[1], at);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ImmutableCallError || e instanceof CallNotFoundError || e instanceof CallAlreadyClosedError)
      return NextResponse.json({ ok: false, message: e.message }, { status: 409 });
    return NextResponse.json(
      { ok: false, message: `校验失败：${schemaMessage(e)}` },
      { status: 400 }
    );
  }
}

/** DELETE /api/admin/calls —— 删除误建的判断（body: {id}；仅用于清理，非改写历史） */
export async function callsDELETE(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    if (!id) throw new Error("缺少 id");
    const records = await readCallRecords();
    if (!records.some((r) => r.call.id === id))
      return NextResponse.json({ ok: false, message: "记录不存在" }, { status: 404 });
    await saveCallRecords(records.filter((r) => r.call.id !== id));
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: e instanceof Error ? e.message : "删除失败" },
      { status: 400 }
    );
  }
}

/** POST /api/admin/calls/disclosure —— 更新利益披露（锁定字段原样校验由数据层保证） */
export async function callsDisclosurePOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    if (!id) throw new Error("缺少 id");
    const disclosure = stripNulls(body.disclosure ?? {});
    await updateCallDisclosure(id, disclosure as Parameters<typeof updateCallDisclosure>[1]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ImmutableCallError || e instanceof CallNotFoundError)
      return NextResponse.json({ ok: false, message: e.message }, { status: 409 });
    return NextResponse.json(
      { ok: false, message: `校验失败：${schemaMessage(e)}` },
      { status: 400 }
    );
  }
}

/**
 * POST /api/admin/calls/translate —— 补写/重生成英文
 * body: { id?: string, ids?: string[], preview?: boolean, force?: boolean }
 * - id/ids 省略 = 全部记录；force=true = 已有英文也重翻；preview=true = 只返回补丁不写库
 * - 非预览时所有补丁合并为一次写入（一次提交、一次部署）
 */
export async function callsTranslatePOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const body = await req.json();
    const preview = body.preview === true;
    const force = body.force === true;
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids.map((x: unknown) => String(x).trim()).filter(Boolean)
      : body.id
        ? [String(body.id).trim()]
        : [];

    const records = await readCallRecords();
    if (ids.length > 0) {
      const missingIds = ids.filter((id) => !records.some((r) => r.call.id === id));
      if (missingIds.length > 0) {
        return NextResponse.json(
          { ok: false, message: `判断不存在：${missingIds.join("、")}` },
          { status: 404 }
        );
      }
    }
    const targets = ids.length > 0 ? records.filter((r) => ids.includes(r.call.id)) : records;

    const results: Array<{
      id: string;
      translated: boolean;
      missing: string[];
      error?: string;
      note?: string;
      patch?: TranslationPatch;
    }> = [];
    const patches: Record<string, TranslationPatch> = {};

    for (const record of targets) {
      const id = record.call.id;
      const plan = recordSourceFields(record, { force });
      if (Object.keys(plan).length === 0) {
        results.push({ id, translated: false, missing: [], note: "已全部有英文" });
        continue;
      }
      const en = await tryTranslate(`补译 ${id}`, () => translateRecord(record, { force }));
      if (!en.value) {
        results.push({ id, translated: false, missing: Object.keys(plan), error: en.error ?? "翻译失败" });
        continue;
      }
      const patch = en.value.patch;
      const hasPatch =
        Object.keys(patch.call ?? {}).length > 0 ||
        Object.keys(patch.updates ?? {}).length > 0 ||
        Object.keys(patch.outcome ?? {}).length > 0;
      if (hasPatch) patches[id] = patch;
      results.push({
        id,
        translated: hasPatch,
        missing: en.value.missing,
        ...(preview ? { patch } : {}),
      });
    }

    if (!preview && Object.keys(patches).length > 0) {
      let next = records;
      for (const [id, patch] of Object.entries(patches)) {
        next = applySetTranslations(next, id, patch);
      }
      await saveCallRecords(next);
    }

    return NextResponse.json({
      ok: true,
      preview,
      written: preview ? 0 : Object.keys(patches).length,
      results,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: e instanceof Error ? e.message : "翻译失败" },
      { status: 400 }
    );
  }
}

/* ==================== AI 复盘草稿生成（DeepTime） ==================== */

/**
 * POST /api/admin/calls/review —— 关闭复盘前生成 AI 复盘草稿
 * 输入：判断快照 + 全部更新 + 行情（结束价/判断后最高最低市值，服务端自动补齐）
 * 输出：{ verdict, verdictReason, mistakeType, lessons, market } —— 全部可编辑，人工确认后入库
 * 红线：数字全部由服务端注入 prompt，禁止模型编造；过程记录不足时如实说明。
 */
export async function callsReviewPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  if (!aiConfigured()) {
    return NextResponse.json({ ok: false, message: "未配置 DEEPTIME_API_KEY" }, { status: 500 });
  }
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    if (!id) throw new Error("缺少 id");

    const records = await readCallRecords();
    const record = records.find((r) => r.call.id === id);
    if (!record) return NextResponse.json({ ok: false, message: "判断不存在" }, { status: 404 });
    if (record.outcome) return NextResponse.json({ ok: false, message: "该判断已复盘" }, { status: 409 });
    const { call, updates } = record;

    /* 行情：优先用表单已填值，否则服务端抓取补齐 */
    let priceAtClose = Number(body.priceAtClose) || 0;
    const data = await fetchCoinData(call.contractAddress, { pairAddress: call.pairAddress }).catch(() => null);
    if (!priceAtClose && data?.priceUsd) priceAtClose = data.priceUsd;
    /* 高低点与最大回撤与正式复盘同一口径（calls-extremes.ts），窗口终点取当前时间 */
    const asOf = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 16) + ":00";
    const extremes = await fetchPostCallExtremes(call, asOf, priceAtClose || undefined);
    const maxMcap = extremes?.maxMcapAfterCall ?? (Number(body.maxMcapAfterCall) || 0);
    const minMcap = extremes?.minMcapAfterCall ?? (Number(body.minMcapAfterCall) || 0);
    const returnPct = priceAtClose ? Math.round(((priceAtClose / call.priceAtCall - 1) * 100) * 100) / 100 : null;

    const fmtU = (n: number | null | undefined) => (n ? `$${Math.round(n).toLocaleString()}` : "未知");
    const material = [
      `【判断快照】（发布于 ${call.calledAt}，发布后锁定未改动）`,
      `代币：${call.tokenName}（$${call.symbol}）· ${call.chain}`,
      `立场：${call.stance}｜判断时价格 $${call.priceAtCall}｜判断时市值 ${fmtU(call.mcapAtCall)}`,
      `一句话叙事：${call.narrative}`,
      `判断依据（thesis）：${call.thesis}`,
      `催化剂：${call.catalysts.join("；") || "未填写"}`,
      `风险：${call.risks.join("；") || "未填写"}`,
      `证伪条件（什么情况算错）：${call.invalidation}`,
      `成功标准：${call.successCriteria || "未填写"}｜目标市值 ${fmtU(call.targetMcap)}｜止损市值 ${fmtU(call.stopMcap)}`,
      `利益披露：持仓=${call.disclosure.position}${call.disclosure.entryPrice ? `（成本 $${call.disclosure.entryPrice}）` : ""}｜有合作=${call.disclosure.sponsored}｜含返佣=${call.disclosure.referral}`,
      ``,
      `【过程更新】共 ${updates.length} 条（时间｜类型｜当时价格｜内容）：`,
      ...(updates.length > 0
        ? updates.map((u) => `- ${u.at}｜${u.type}${u.positionAction ? `(${u.positionAction})` : ""}｜${u.priceAt ? `$${u.priceAt}` : "无价格"}｜${u.content}`)
        : ["（无任何过程更新）"]),
      ``,
      `【结果数据】当前/结束价格 ${priceAtClose ? `$${priceAtClose}` : "未知"}｜判断以来收益率 ${returnPct !== null ? `${returnPct}%` : "未知"}｜判断后最高市值 ${fmtU(maxMcap)}｜判断后最低市值 ${fmtU(minMcap)}${extremes ? `｜区间最大回撤 ${extremes.maxDrawdown}%（${extremes.samples} 根日线）` : "｜区间最大回撤 未知（K 线不可用）"}`,
    ].join("\n");

    const prompt = `${material}

请基于以上材料生成复盘草稿。要求：
1. 只使用材料中的事实与数字，禁止编造任何价格、日期、事件；材料没有的如实说明。
2. verdict 判定标准：收益率>+10% 且论点核心兑现=correct；-10%~+10% 之间或部分兑现=partly；<-10% 或证伪条件已触发=wrong；数据严重不足=unresolved。
3. 若过程更新少于 2 条，在 lessons 中如实指出"过程记录不足，复盘粒度受限"。
4. lessons 用 Markdown 三段（每段 2-4 句，直接、具体、不留情面）：
   ## 判断对照 —— 当时的论点 vs 实际走势，对在哪、错在哪
   ## 信号复盘 —— 哪些催化剂/风险/证伪条件应验了，哪些没有
   ## 可执行规则 —— 下次遇到同类情况，一条可以立刻执行的具体规则
5. 严格输出 JSON（不要任何其他文字）：
{"verdict":"correct|partly|wrong|unresolved","verdictReason":"不超过80字的判定理由","mistakeType":"narrative-fade|late-entry|liquidity|rug|timing|sizing|other|null（仅 wrong/partly 时给出）","lessons":"上述三段 Markdown"}`;

    const r = await chatCompletion({
      temperature: 0.3,
      json: true,
      messages: [{ role: "user", content: prompt }],
    });
    const parsed = JSON.parse(r.content) as {
      verdict?: string; verdictReason?: string; mistakeType?: string | null; lessons?: string;
    };

    const VERDICTS_OK = ["correct", "partly", "wrong", "unresolved"];
    const MISTAKES_OK = ["narrative-fade", "late-entry", "liquidity", "rug", "timing", "sizing", "other"];
    const verdict = VERDICTS_OK.includes(parsed.verdict ?? "") ? parsed.verdict : "unresolved";
    const mistakeType =
      parsed.mistakeType && MISTAKES_OK.includes(parsed.mistakeType) ? parsed.mistakeType : null;
    const lessons = `${String(parsed.lessons ?? "").trim()}\n\n> 本复盘由 AI 辅助起草，经人工确认。`;

    return NextResponse.json({
      ok: true,
      verdict,
      verdictReason: String(parsed.verdictReason ?? ""),
      mistakeType,
      lessons,
      market: {
        priceAtClose: priceAtClose || null,
        maxMcapAfterCall: maxMcap || null,
        minMcapAfterCall: minMcap || null,
        maxDrawdown: extremes?.maxDrawdown ?? null,
        returnPct,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `复盘生成失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
}


/* ---------------- MemeRadar：采集日志（阶段 1） ---------------- */

export async function radarLogsGET() {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb, recentIngestLogs, lastOkIngestAt } = await import("@/lib/radar/db");
    const db = radarDb();
    const now = Math.floor(Date.now() / 1000);
    const lastOk = lastOkIngestAt(db);
    const count = (table: string) =>
      (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    const logs = recentIngestLogs(db, 20);
    const pushes = db
      .prepare("SELECT id, kind, target, status, error, sent_at FROM push_log ORDER BY id DESC LIMIT 5")
      .all();
    return NextResponse.json({
      ok: true,
      health: {
        lastOkIngestAt: lastOk,
        ageSec: lastOk === null ? null : now - lastOk,
        healthy: lastOk !== null && now - lastOk < 20 * 60,
      },
      counts: {
        tokens: count("tokens"),
        snapshots: count("token_snapshots"),
      },
      logs,
      pushes,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `读取 Radar 日志失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
}


/* ---------------- MemeRadar：审核队列与叙事管理（阶段 2） ---------------- */

export async function radarReviewGET() {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();
    const queue = db
      .prepare(
        `SELECT nt.token_id, nt.narrative_id, nt.relevance, nt.created_at,
                t.symbol, t.name AS token_name, t.chain, t.address, t.image_url,
                n.slug AS narrative_slug, n.name_zh AS narrative_name
         FROM narrative_tokens nt
         JOIN tokens t ON t.id = nt.token_id
         JOIN narratives n ON n.id = nt.narrative_id
         WHERE nt.reviewed = 0 AND nt.removed_at IS NULL
         ORDER BY nt.created_at DESC LIMIT 200`
      )
      .all();
    const narratives = db
      .prepare("SELECT id, slug, name_zh FROM narratives WHERE status = 'active' ORDER BY name_zh")
      .all();
    return NextResponse.json({ ok: true, queue, narratives });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function radarReviewPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as {
    action?: string; tokenId?: number; narrativeId?: number; newNarrativeId?: number;
  } | null;
  if (!body?.action || !body.tokenId || !body.narrativeId) return badRequest("参数不完整");
  const { radarDb } = await import("@/lib/radar/db");
  const db = radarDb();
  try {
    if (body.action === "approve") {
      const r = db
        .prepare("UPDATE narrative_tokens SET reviewed = 1, source = 'manual' WHERE token_id = ? AND narrative_id = ? AND removed_at IS NULL")
        .run(body.tokenId, body.narrativeId);
      return NextResponse.json({ ok: true, changed: r.changes });
    }
    if (body.action === "remove") {
      const r = db
        .prepare("UPDATE narrative_tokens SET removed_at = datetime('now') WHERE token_id = ? AND narrative_id = ? AND removed_at IS NULL")
        .run(body.tokenId, body.narrativeId);
      return NextResponse.json({ ok: true, changed: r.changes });
    }
    if (body.action === "reassign") {
      if (!body.newNarrativeId) return badRequest("缺少 newNarrativeId");
      db.transaction(() => {
        db.prepare("UPDATE narrative_tokens SET removed_at = datetime('now') WHERE token_id = ? AND narrative_id = ?")
          .run(body.tokenId, body.narrativeId);
        db.prepare(
          `INSERT INTO narrative_tokens (narrative_id, token_id, relevance, source, reviewed)
           VALUES (?, ?, 1.0, 'manual', 1)
           ON CONFLICT(narrative_id, token_id) DO UPDATE SET removed_at = NULL, reviewed = 1, source = 'manual'`
        ).run(body.newNarrativeId, body.tokenId);
      })();
      return NextResponse.json({ ok: true });
    }
    return badRequest("未知 action");
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function radarNarrativesGET() {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();
    const list = db
      .prepare(
        `SELECT n.*,
                (SELECT COUNT(*) FROM narrative_tokens nt WHERE nt.narrative_id = n.id AND nt.reviewed = 1 AND nt.removed_at IS NULL) AS token_count,
                (SELECT COUNT(*) FROM narrative_tokens nt WHERE nt.narrative_id = n.id AND nt.reviewed = 0 AND nt.removed_at IS NULL) AS pending_count,
                (SELECT hs.heat FROM narrative_heat_snapshots hs WHERE hs.narrative_id = n.id ORDER BY hs.ts DESC LIMIT 1) AS heat,
                (SELECT hs.lifecycle FROM narrative_heat_snapshots hs WHERE hs.narrative_id = n.id ORDER BY hs.ts DESC LIMIT 1) AS lifecycle
         FROM narratives n ORDER BY n.id`
      )
      .all();
    return NextResponse.json({ ok: true, narratives: list });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

const NARRATIVE_CATEGORIES = new Set(["ai", "animal", "culture", "people", "infra", "defi", "gaming", "other"]);

export async function radarNarrativesPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as {
    action?: string; id?: number; slug?: string; name_en?: string; name_zh?: string;
    category?: string; keywords?: string; status?: string;
  } | null;
  if (!body?.action) return badRequest("缺少 action");
  const { radarDb } = await import("@/lib/radar/db");
  const db = radarDb();
  const clean = (s: unknown, max = 100) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  try {
    if (body.action === "create") {
      const slug = clean(body.slug, 40).toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(slug)) return badRequest("slug 只能是小写字母/数字/短横线");
      if (!clean(body.name_en) || !clean(body.name_zh)) return badRequest("中英文名称必填");
      const category = NARRATIVE_CATEGORIES.has(body.category ?? "") ? body.category! : "other";
      const r = db
        .prepare("INSERT INTO narratives (slug, name_en, name_zh, category, keywords) VALUES (?, ?, ?, ?, ?)")
        .run(slug, clean(body.name_en), clean(body.name_zh), category, clean(body.keywords, 300));
      return NextResponse.json({ ok: true, id: r.lastInsertRowid });
    }
    if (body.action === "update") {
      if (!body.id) return badRequest("缺少 id");
      const category = NARRATIVE_CATEGORIES.has(body.category ?? "") ? body.category! : "other";
      const status = body.status === "dormant" || body.status === "archived" ? body.status : "active";
      const r = db
        .prepare("UPDATE narratives SET name_en = ?, name_zh = ?, category = ?, keywords = ?, status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(clean(body.name_en), clean(body.name_zh), category, clean(body.keywords, 300), status, body.id);
      return NextResponse.json({ ok: true, changed: r.changes });
    }
    return badRequest("未知 action");
  } catch (e) {
    const msg = String(e);
    if (msg.includes("UNIQUE")) return badRequest("slug 已存在");
    return NextResponse.json({ ok: false, message: msg.slice(0, 200) }, { status: 500 });
  }
}


/* ---------------- MemeRadar：内容管线（阶段 4） ---------------- */

export async function radarContentPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as { action?: string; slug?: string } | null;
  if (!body?.action) return badRequest("缺少 action");
  try {
    const { radarDb, logIngest } = await import("@/lib/radar/db");
    const db = radarDb();
    const t0 = Date.now();

    if (body.action === "generate-summary") {
      const slug = String(body.slug ?? "").trim();
      if (!/^[a-z0-9-]{2,40}$/.test(slug)) return badRequest("slug 不合法");
      const { generateNarrativeSummary } = await import("@/lib/radar/content");
      const r = await generateNarrativeSummary(db, slug);
      if (!r) return badRequest("该叙事还没有热度数据，无法生成摘要");
      logIngest(db, { source: "ai-content", items: r.tokens, ok: true, durationMs: Date.now() - t0 });
      return NextResponse.json({ ok: true, tokens: r.tokens });
    }
    if (body.action === "generate-brief") {
      const { generateTopSummaries, generateDailyBrief } = await import("@/lib/radar/content");
      const s = await generateTopSummaries(db);
      const b = await generateDailyBrief(db, Math.floor(Date.now() / 1000));
      logIngest(db, { source: "ai-content", items: s.tokens + b.tokens, ok: true, durationMs: Date.now() - t0 });
      return NextResponse.json({ ok: true, summaries: s, brief: b });
    }
    if (body.action === "push-brief") {
      const { pushDailyBrief } = await import("@/lib/radar/push");
      const r = await pushDailyBrief(db);
      return NextResponse.json({ ok: r.pushed || Boolean(r.delayed), ...r });
    }
    return badRequest("未知 action");
  } catch (e) {
    return NextResponse.json(
      { ok: false, message: `内容生成失败：${e instanceof Error ? e.message : e}` },
      { status: 500 }
    );
  }
}


/* ---------------- MemeRadar：代币归属管理与手动添加（修复 #1 #3） ---------------- */

const RADAR_CHAINS = ["solana", "robinhood", "bsc", "base"];

/** GET /api/admin/radar/tokens?q= —— 按 symbol/名称/地址搜索代币及其叙事归属 */
export async function radarTokensGET(req: Request) {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
    const unassignedOnly = url.searchParams.get("filter") === "unassigned";
    const like = `%${q}%`;
    /* 无叙事归属 = 没有任何未移除的映射 且 未封禁（封禁币不需要归属） */
    const unassignedCond = `NOT EXISTS (SELECT 1 FROM narrative_tokens nt WHERE nt.token_id = tokens.id AND nt.removed_at IS NULL) AND banned = 0`;
    const cols = "SELECT id, chain, address, symbol, name, image_url, classify_status, banned FROM tokens";
    let tokens;
    if (q && unassignedOnly) {
      tokens = db.prepare(`${cols} WHERE is_simulated = 0 AND (symbol LIKE ? OR name LIKE ? OR address LIKE ?) AND ${unassignedCond} ORDER BY id DESC LIMIT 50`).all(like, like, like);
    } else if (q) {
      tokens = db.prepare(`${cols} WHERE is_simulated = 0 AND (symbol LIKE ? OR name LIKE ? OR address LIKE ?) ORDER BY banned ASC, id DESC LIMIT 30`).all(like, like, like);
    } else if (unassignedOnly) {
      tokens = db.prepare(`${cols} WHERE is_simulated = 0 AND ${unassignedCond} ORDER BY id DESC LIMIT 50`).all();
    } else {
      tokens = db.prepare(`${cols} WHERE is_simulated = 0 ORDER BY banned ASC, id DESC LIMIT 30`).all();
    }
    const unassignedCount = (db.prepare(`SELECT COUNT(*) AS n FROM tokens WHERE is_simulated = 0 AND ${unassignedCond}`).get() as { n: number }).n;
    const mapStmt = db.prepare(
      `SELECT nt.narrative_id, nt.reviewed, nt.source, n.name_zh, n.slug
       FROM narrative_tokens nt JOIN narratives n ON n.id = nt.narrative_id
       WHERE nt.token_id = ? AND nt.removed_at IS NULL ORDER BY nt.created_at`
    );
    const withMappings = (tokens as Array<{ id: number }>).map((t) => ({
      ...t,
      mappings: mapStmt.all(t.id),
    }));
    const narratives = db
      .prepare("SELECT id, slug, name_zh FROM narratives WHERE status = 'active' ORDER BY name_zh")
      .all();
    return NextResponse.json({ ok: true, tokens: withMappings, narratives, unassignedCount });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

/** POST /api/admin/radar/tokens —— lookup（查重+预览）/ add（入库+挂叙事）/ assign（追加叙事） */
export async function radarTokensPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as {
    action?: string; ca?: string; narrativeIds?: number[]; tokenId?: number; narrativeId?: number;
  } | null;
  if (!body?.action) return badRequest("缺少 action");
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();

    if (body.action === "ban" || body.action === "unban") {
      if (!body.tokenId) return badRequest("缺少 tokenId");
      const ban = body.action === "ban";
      db.transaction(() => {
        db.prepare("UPDATE tokens SET banned = ? WHERE id = ?").run(ban ? 1 : 0, body.tokenId);
        if (ban) {
          /* 删除 = 全部叙事除名（软删除留痕）+ 停止采集与计分 */
          db.prepare("UPDATE narrative_tokens SET removed_at = datetime('now') WHERE token_id = ? AND removed_at IS NULL").run(body.tokenId);
        }
      })();
      /* 立即重算热度，不用等下一轮采集 */
      try {
        const { computeAndStoreHeat } = await import("@/lib/radar/engine");
        computeAndStoreHeat(db, Math.floor(Date.now() / 1000));
      } catch { /* 重算失败等下轮 cron */ }
      return NextResponse.json({ ok: true, banned: ban });
    }

    if (body.action === "assign") {
      if (!body.tokenId || !body.narrativeId) return badRequest("参数不完整");
      db.prepare(
        `INSERT INTO narrative_tokens (narrative_id, token_id, relevance, source, reviewed)
         VALUES (?, ?, 1.0, 'manual', 1)
         ON CONFLICT(narrative_id, token_id) DO UPDATE SET removed_at = NULL, reviewed = 1, source = 'manual'`
      ).run(body.narrativeId, body.tokenId);
      return NextResponse.json({ ok: true });
    }

    /* P1-2 修复：EVM 地址统一小写后再查重/入库，防止 checksummed 输入绕过查重产生重复代币 */
    const ca = normalizeAddress(String(body.ca ?? "").trim());
    if (!/^[0-9a-zA-Z]{20,80}$/.test(ca)) return badRequest("CA 格式不正确");

    /* 查重：地址可能跨链撞车，全部列出 */
    const existing = db
      .prepare("SELECT id, chain, address, symbol, name, image_url FROM tokens WHERE address = ? AND is_simulated = 0")
      .all(ca) as Array<{ id: number; chain: string; symbol: string; name: string; image_url: string | null }>;
    if (body.action === "lookup" && existing.length > 0) {
      const mapStmt = db.prepare(
        `SELECT n.name_zh, nt.reviewed FROM narrative_tokens nt JOIN narratives n ON n.id = nt.narrative_id
         WHERE nt.token_id = ? AND nt.removed_at IS NULL`
      );
      return NextResponse.json({
        ok: true,
        exists: true,
        tokens: existing.map((t) => ({ ...t, narratives: mapStmt.all(t.id) })),
      });
    }

    /* 从 DexScreener 拉取代币信息 */
    const data = await fetchCoinData(ca);
    if (!data) return badRequest("DexScreener 查不到该合约（可能太新或无流动性）");
    if (!RADAR_CHAINS.includes(data.chainId)) {
      return badRequest(`该代币在 ${data.chainId} 链，Radar 暂只支持 ${RADAR_CHAINS.join(" / ")}`);
    }

    if (body.action === "lookup") {
      return NextResponse.json({
        ok: true,
        exists: false,
        preview: {
          chain: data.chainId,
          address: ca,
          symbol: data.symbol,
          name: data.name,
          image_url: data.imageUrl ?? null,
          price: data.priceUsd,
          mcap: data.marketCap ?? data.fdv ?? null,
        },
      });
    }

    if (body.action === "add") {
      const narrativeIds = Array.isArray(body.narrativeIds) ? body.narrativeIds.filter((x) => Number.isInteger(x)) : [];
      if (narrativeIds.length === 0) return badRequest("至少选择一个叙事");
      const now = Math.floor(Date.now() / 1000);
      let tokenId: number;
      db.transaction(() => {
        db.prepare(
          `INSERT INTO tokens (chain, address, symbol, name, image_url, pair_address, classify_status)
           VALUES (?, ?, ?, ?, ?, ?, 'done')
           ON CONFLICT(chain, address) DO UPDATE SET
             symbol = excluded.symbol, name = excluded.name,
             image_url = COALESCE(excluded.image_url, tokens.image_url),
             pair_address = COALESCE(excluded.pair_address, tokens.pair_address),
             banned = 0`
        ).run(data.chainId, ca, data.symbol, data.name, data.imageUrl ?? null, data.pairAddress ?? null);
        tokenId = (db.prepare("SELECT id FROM tokens WHERE chain = ? AND address = ?").get(data.chainId, ca) as { id: number }).id;
        /* 立即写一条快照，前台马上有数据 */
        db.prepare(
          `INSERT OR REPLACE INTO token_snapshots (token_id, ts, price_usd, mcap, volume_24h, liquidity, change_24h, boosts)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0)`
        ).run(tokenId, now, data.priceUsd ?? null, data.marketCap ?? data.fdv ?? null, data.volume24h ?? null, data.liquidity ?? null, data.change24h ?? null);
        const ins = db.prepare(
          `INSERT INTO narrative_tokens (narrative_id, token_id, relevance, source, reviewed)
           VALUES (?, ?, 1.0, 'manual', 1)
           ON CONFLICT(narrative_id, token_id) DO UPDATE SET removed_at = NULL, reviewed = 1, source = 'manual'`
        );
        for (const nid of narrativeIds) ins.run(nid, tokenId);
      })();
      return NextResponse.json({ ok: true, tokenId: tokenId!, alreadyExisted: existing.length > 0 });
    }
    return badRequest("未知 action");
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}


/* ---------------- MemeRadar：用户反馈（批次 C） ---------------- */

export async function radarFeedbackGET() {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const rows = radarDb()
      .prepare("SELECT * FROM feedback ORDER BY resolved ASC, id DESC LIMIT 100")
      .all();
    return NextResponse.json({ ok: true, feedback: rows });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function radarFeedbackPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as { action?: string; id?: number } | null;
  if (body?.action !== "resolve" || !body.id) return badRequest("参数不完整");
  const { radarDb } = await import("@/lib/radar/db");
  radarDb().prepare("UPDATE feedback SET resolved = 1 WHERE id = ?").run(body.id);
  return NextResponse.json({ ok: true });
}


/* ---------------- V0.3：Emerging Candidates（新叙事候选） ---------------- */

export async function radarCandidatesGET() {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const rows = radarDb()
      .prepare(
        "SELECT id, term, kind, sources_json, communities, first_seen, last_seen, status, narrative_id FROM emerging_candidates ORDER BY status = 'watching' DESC, last_seen DESC LIMIT 100"
      )
      .all();
    return NextResponse.json({ ok: true, candidates: rows });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function radarCandidatesPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as { action?: string; id?: number } | null;
  if (!body?.id || !["approve", "reject"].includes(body.action ?? "")) return badRequest("参数不完整");
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();
    const cand = db.prepare("SELECT * FROM emerging_candidates WHERE id = ?").get(body.id) as
      | { id: number; term: string; kind: string; status: string }
      | undefined;
    if (!cand) return badRequest("候选不存在");

    if (body.action === "reject") {
      db.prepare("UPDATE emerging_candidates SET status = 'rejected' WHERE id = ?").run(body.id);
      return NextResponse.json({ ok: true });
    }

    /* 转正：创建叙事（名称=词条，可后台再改）+ 社交匹配规则（CA 进 token_addresses） */
    const baseSlug =
      cand.term.toLowerCase().replace(/^0x/, "ca-").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) ||
      `cand-${cand.id}`;
    let slug = baseSlug;
    let n = 1;
    while (db.prepare("SELECT id FROM narratives WHERE slug = ?").get(slug)) slug = `${baseSlug}-${++n}`;
    const nid = db.transaction(() => {
      db.prepare(
        "INSERT INTO narratives (slug, name_en, name_zh, category, keywords) VALUES (?, ?, ?, 'other', ?)"
      ).run(slug, cand.term, cand.term, cand.kind === "ca" ? "" : cand.term);
      const id = (db.prepare("SELECT id FROM narratives WHERE slug = ?").get(slug) as { id: number }).id;
      db.prepare(
        "INSERT INTO social_match_rules (narrative_id, keywords, token_addresses) VALUES (?, ?, ?)"
      ).run(id, cand.kind === "term" ? cand.term : "", cand.kind === "ca" ? cand.term : "");
      db.prepare("UPDATE emerging_candidates SET status = 'approved', narrative_id = ? WHERE id = ?").run(id, body.id);
      return id;
    })();
    return NextResponse.json({ ok: true, narrativeId: nid, slug });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}


/* ---------------- V0.3 S4：社交合规面板 ---------------- */

export async function radarSocialGET() {
  if (!isAuthed()) return unauthorized();
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();
    const sources = ["hackernews", "github", "rss", "bluesky", "telegram", "reddit"].map((platform) => {
      const row = db.prepare("SELECT enabled FROM social_sources WHERE platform = ?").get(platform) as { enabled: number } | undefined;
      const lastLog = db.prepare("SELECT ok, items, ran_at FROM ingest_log WHERE source = ? ORDER BY id DESC LIMIT 1").get(`social-${platform}`) as
        | { ok: number; items: number; ran_at: string }
        | undefined;
      const mentions = (db.prepare("SELECT COUNT(*) n FROM social_mentions WHERE platform = ?").get(platform) as { n: number }).n;
      return {
        platform,
        enabled: row ? row.enabled === 1 : platform !== "reddit",
        registered: Boolean(row),
        lastRun: lastLog ?? null,
        mentions,
      };
    });
    const communities = db
      .prepare("SELECT id, platform, external_id, display_name, enabled, authorized_by FROM social_communities ORDER BY platform, id")
      .all();
    const purges = db.prepare("SELECT scope, deleted, ran_at FROM social_purge_log ORDER BY id DESC LIMIT 10").all();
    const totals = {
      mentions: (db.prepare("SELECT COUNT(*) n FROM social_mentions").get() as { n: number }).n,
      candidates: (db.prepare("SELECT COUNT(*) n FROM emerging_candidates WHERE status IN ('new','watching')").get() as { n: number }).n,
    };
    return NextResponse.json({ ok: true, sources, communities, purges, totals });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function radarSocialPOST(req: Request) {
  if (!isAuthed()) return unauthorized();
  const body = (await req.json().catch(() => null)) as {
    action?: string; platform?: string; enabled?: boolean;
    id?: number; externalId?: string; displayName?: string;
  } | null;
  if (!body?.action) return badRequest("缺少 action");
  try {
    const { radarDb } = await import("@/lib/radar/db");
    const db = radarDb();
    if (body.action === "toggle-source") {
      const platform = String(body.platform ?? "");
      if (!/^[a-z]+$/.test(platform)) return badRequest("platform 不合法");
      db.prepare(
        `INSERT INTO social_sources (platform, enabled) VALUES (?, ?)
         ON CONFLICT(platform) DO UPDATE SET enabled = excluded.enabled`
      ).run(platform, body.enabled ? 1 : 0);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "add-community") {
      const platform = String(body.platform ?? "");
      const externalId = String(body.externalId ?? "").trim().slice(0, 300);
      if (!["rss", "github", "telegram"].includes(platform) || externalId.length < 3) return badRequest("参数不完整");
      if (platform === "rss") {
        const { isFeedUrlAllowed } = await import("@/lib/radar/social/adapters");
        if (!isFeedUrlAllowed(externalId)) return badRequest("Feed URL 不合法（仅允许公网 http/https）");
      }
      db.prepare(
        "INSERT OR IGNORE INTO social_communities (platform, external_id, display_name, authorized_by) VALUES (?, ?, ?, ?)"
      ).run(platform, externalId, String(body.displayName ?? externalId).slice(0, 80), "admin-panel");
      return NextResponse.json({ ok: true });
    }
    if (body.action === "toggle-community") {
      if (!body.id) return badRequest("缺少 id");
      db.prepare("UPDATE social_communities SET enabled = ? WHERE id = ?").run(body.enabled ? 1 : 0, body.id);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "purge-community") {
      if (!body.id) return badRequest("缺少 id");
      const deleted = db.transaction(() => {
        const d = db.prepare("DELETE FROM social_mentions WHERE community_id = ?").run(body.id).changes;
        db.prepare("UPDATE social_communities SET enabled = 0 WHERE id = ?").run(body.id);
        db.prepare("INSERT INTO social_purge_log (scope, deleted) VALUES (?, ?)").run(`community:${body.id}`, d);
        return d;
      })();
      return NextResponse.json({ ok: true, deleted });
    }
    return badRequest("未知 action");
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e).slice(0, 200) }, { status: 500 });
  }
}
