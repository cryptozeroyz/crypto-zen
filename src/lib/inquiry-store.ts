import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const INQUIRY_SERVICES = ["operations", "research", "geo", "website", "dashboard", "sop"] as const;
export const InquirySchema = z.object({
  id: z.string().uuid(),
  requestId: z.string().min(8).max(80),
  receivedAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  service: z.enum(INQUIRY_SERVICES),
  name: z.string().max(80).optional(),
  contact: z.string().min(3).max(160),
  message: z.string().min(10).max(2000),
  locale: z.enum(["zh", "en"]),
  consent: z.literal(true),
  source: z.literal("CryptoZen"),
  syncStatus: z.enum(["local", "pending", "synced", "failed"]),
  syncAttempts: z.number().int().nonnegative().max(20),
  nextRetryAt: z.string().datetime().optional(),
  lastError: z.string().max(240).optional(),
});
export type Inquiry = z.infer<typeof InquirySchema>;

export const InquiryInputSchema = z.object({
  requestId: z.string().min(8).max(80),
  service: z.enum(INQUIRY_SERVICES),
  name: z.string().max(80).optional(),
  contact: z.string().min(3).max(160),
  message: z.string().min(10).max(2000),
  locale: z.enum(["zh", "en"]),
  consent: z.literal(true),
  startedAt: z.number().int().nonnegative(),
  website: z.string().max(0).optional().or(z.literal("")),
});
export type InquiryInput = z.infer<typeof InquiryInputSchema>;

function storePath(): string {
  return process.env.INQUIRY_DB_PATH || (process.env.NODE_ENV === "production"
    ? "/home/crypto/data/inquiries.json"
    : path.join(process.cwd(), "data", "inquiries.json"));
}

export async function readInquiries(): Promise<Inquiry[]> {
  try {
    const raw = await fs.promises.readFile(storePath(), "utf8");
    const data = JSON.parse(raw) as unknown;
    return Array.isArray(data) ? data.map((item) => InquirySchema.parse(item)) : [];
  } catch {
    return [];
  }
}

async function writeInquiries(inquiries: Inquiry[]): Promise<void> {
  const file = storePath();
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.promises.writeFile(temporary, JSON.stringify(inquiries, null, 2), { mode: 0o600 });
  await fs.promises.rename(temporary, file);
}

export async function createInquiry(input: InquiryInput): Promise<{ inquiry: Inquiry; duplicate: boolean }> {
  const parsed = InquiryInputSchema.parse(input);
  if (Date.now() - parsed.startedAt < 3000 || parsed.startedAt > Date.now() + 60_000) {
    throw new Error("提交时间异常，请刷新页面后重试");
  }
  const now = new Date().toISOString();
  const inquiry: Inquiry = {
    id: crypto.randomUUID(),
    requestId: parsed.requestId,
    receivedAt: now,
    updatedAt: now,
    service: parsed.service,
    name: parsed.name?.trim() || undefined,
    contact: parsed.contact.trim(),
    message: parsed.message.trim(),
    locale: parsed.locale,
    consent: parsed.consent,
    source: "CryptoZen",
    syncStatus: crmConfigured() ? "pending" : "local",
    syncAttempts: 0,
    nextRetryAt: crmConfigured() ? now : undefined,
  };
  const inquiries = await readInquiries();
  const duplicate = inquiries.find((item) => item.requestId === parsed.requestId);
  if (duplicate) return { inquiry: duplicate, duplicate: true };
  await writeInquiries([inquiry, ...inquiries]);
  return { inquiry, duplicate: false };
}

function crmConfigured(): boolean {
  return Boolean(process.env.PEEK_CRM_SYNC_URL && process.env.PEEK_CRM_SYNC_TOKEN);
}

export function isCrmConfigured(): boolean {
  return crmConfigured();
}

async function syncOne(inquiry: Inquiry): Promise<Inquiry> {
  const endpoint = process.env.PEEK_CRM_SYNC_URL as string;
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || (url.hostname !== "peekgeolab.com" && !url.hostname.endsWith(".peekgeolab.com"))) {
    return { ...inquiry, syncStatus: "failed", lastError: "CRM 同步地址不受支持", updatedAt: new Date().toISOString() };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.PEEK_CRM_SYNC_TOKEN}`,
        "Idempotency-Key": inquiry.requestId,
      },
      body: JSON.stringify({
        requestId: inquiry.requestId,
        source: "CryptoZen",
        service: inquiry.service,
        name: inquiry.name,
        contact: inquiry.contact,
        message: inquiry.message,
        locale: inquiry.locale,
        consent: inquiry.consent,
        receivedAt: inquiry.receivedAt,
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`CRM ${response.status}`);
    return { ...inquiry, syncStatus: "synced", lastError: undefined, nextRetryAt: undefined, updatedAt: new Date().toISOString() };
  } catch (error) {
    const attempts = inquiry.syncAttempts + 1;
    return {
      ...inquiry,
      syncStatus: "failed",
      syncAttempts: attempts,
      nextRetryAt: new Date(Date.now() + Math.min(60 * 60 * 1000, 60_000 * 2 ** Math.max(0, attempts - 1))).toISOString(),
      lastError: error instanceof Error ? error.message.slice(0, 240) : "CRM 同步失败",
      updatedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function syncPendingInquiries(): Promise<{ configured: boolean; pending: number; synced: number }> {
  if (!crmConfigured()) return { configured: false, pending: 0, synced: 0 };
  const inquiries = await readInquiries();
  const now = Date.now();
  let synced = 0;
  const next = [] as Inquiry[];
  for (const inquiry of inquiries) {
    const due = inquiry.syncStatus === "pending" || (inquiry.syncStatus === "failed" && inquiry.syncAttempts < 5 && (!inquiry.nextRetryAt || Date.parse(inquiry.nextRetryAt) <= now));
    if (!due) {
      next.push(inquiry);
      continue;
    }
    const result = await syncOne(inquiry);
    if (result.syncStatus === "synced") synced += 1;
    next.push(result);
  }
  await writeInquiries(next);
  return { configured: true, pending: next.filter((item) => item.syncStatus !== "synced").length, synced };
}
