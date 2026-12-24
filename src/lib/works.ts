/**
 * works.ts —— 作品数据层
 *
 * 唯一数据源：content/works.json（Zod 校验，类型全部推导）。
 * 中英文字段成对：summary / summaryEn、tags / tagsEn、detail / detailEn、coverAlt / coverAltEn。
 * 只在服务端使用（页面渲染或构建时执行），不要 import 进 client component。
 */

import fs from "fs";
import path from "path";
import { z } from "zod";
import type { Locale } from "@/lib/i18n";

export const WorkKindSchema = z.enum(["service", "site", "miniapp", "tool"]);
export const WorkStatusSchema = z.enum(["live", "building", "archived"]);

export const WorkSchema = z.object({
  /** 稳定标识（kebab-case），用于排序去重与后续详情页路由 */
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  nameEn: z.string().min(1).optional(),
  /** 类型：service 服务与工具 / site 网站 / miniapp 微信小程序 / tool 工具 */
  kind: WorkKindSchema,
  /** 状态：live 在线 / building 建设中 / archived 已归档 */
  status: WorkStatusSchema,
  /** 外部链接；小程序等没有网页时留空 */
  url: z.string().url().optional(),
  summary: z.string().min(1),
  summaryEn: z.string().min(1).optional(),
  /** 更长的介绍（详情页用；总览页不展示） */
  detail: z.string().min(1).optional(),
  detailEn: z.string().min(1).optional(),
  tags: z.array(z.string().min(1)).default([]),
  tagsEn: z.array(z.string().min(1)).optional(),
  /** 封面图（public/ 下的路径，16:10 裁切显示） */
  cover: z.string().min(1).optional(),
  coverAlt: z.string().min(1).optional(),
  coverAltEn: z.string().min(1).optional(),
  /** 展示顺序（小的在前） */
  order: z.number().int().default(0),
});

export type Work = z.infer<typeof WorkSchema>;
export type WorkKind = z.infer<typeof WorkKindSchema>;
export type WorkStatus = z.infer<typeof WorkStatusSchema>;

const WORKS_FILE = path.join(process.cwd(), "content", "works.json");

let cache: { mtimeMs: number; works: Work[] } | null = null;

/** 读取全部作品（按 order 升序）；文件缺失或校验失败时返回空数组并打日志 */
export function readWorks(): Work[] {
  try {
    const stat = fs.statSync(WORKS_FILE);
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.works;
    const raw = fs.readFileSync(WORKS_FILE, "utf8");
    const parsed = z.array(WorkSchema).parse(JSON.parse(raw));
    const works = [...parsed].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    cache = { mtimeMs: stat.mtimeMs, works };
    return works;
  } catch (error) {
    console.error("[works] 读取 content/works.json 失败:", error);
    return [];
  }
}

/** 英文缺失时回退中文（与投研的 pickText 同一策略） */
export function workName(work: Work, locale: Locale): string {
  return locale === "en" && work.nameEn ? work.nameEn : work.name;
}

export function workSummary(work: Work, locale: Locale): string {
  return locale === "en" && work.summaryEn ? work.summaryEn : work.summary;
}

export function workDetail(work: Work, locale: Locale): string | undefined {
  return locale === "en" && work.detailEn ? work.detailEn : work.detail;
}

export function workTags(work: Work, locale: Locale): string[] {
  return locale === "en" && work.tagsEn && work.tagsEn.length > 0 ? work.tagsEn : work.tags;
}

export function workCoverAlt(work: Work, locale: Locale): string {
  if (locale === "en" && work.coverAltEn) return work.coverAltEn;
  return work.coverAlt ?? work.name;
}
