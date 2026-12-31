import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createInquiry, readInquiries, syncPendingInquiries } from "@/lib/inquiry-store";
import type { InquiryInput } from "@/lib/inquiry-store";

const STORE = path.join(process.cwd(), "data", "test-inquiries.json");

function input(overrides: Partial<InquiryInput> = {}): InquiryInput {
  return {
    requestId: "test-request-123456",
    service: "research",
    name: "Test User",
    contact: "test@example.com",
    message: "A valid research inquiry",
    locale: "en",
    consent: true,
    startedAt: Date.now() - 5000,
    website: "",
    ...overrides,
  };
}

beforeEach(() => {
  delete process.env.PEEK_CRM_SYNC_URL;
  delete process.env.PEEK_CRM_SYNC_TOKEN;
  process.env.INQUIRY_DB_PATH = STORE;
  if (fs.existsSync(STORE)) fs.unlinkSync(STORE);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (fs.existsSync(STORE)) fs.unlinkSync(STORE);
});

describe("inquiry store", () => {
  it("creates a local inquiry and deduplicates by requestId", async () => {
    const first = await createInquiry(input());
    const second = await createInquiry(input());
    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.inquiry.id).toBe(first.inquiry.id);
    expect(first.inquiry.source).toBe("CryptoZen");
    expect(first.inquiry.syncStatus).toBe("local");
    expect(await readInquiries()).toHaveLength(1);
  });

  it("rejects bot fields and implausible submission times", async () => {
    await expect(createInquiry(input({ website: "spam" }))).rejects.toThrow();
    await expect(createInquiry(input({ startedAt: Date.now() - 1000 }))).rejects.toThrow("提交时间异常");
  });

  it("syncs only required fields with authentication and idempotency", async () => {
    process.env.PEEK_CRM_SYNC_URL = "https://crm.peekgeolab.com/api/leads";
    process.env.PEEK_CRM_SYNC_TOKEN = "secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await createInquiry(input());
    const result = await syncPendingInquiries();
    expect(result.synced).toBe(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://crm.peekgeolab.com/api/leads");
    expect(options.headers.Authorization).toBe("Bearer secret");
    expect(options.headers["Idempotency-Key"]).toBe("test-request-123456");
    const payload = JSON.parse(options.body);
    expect(payload).toMatchObject({ requestId: "test-request-123456", source: "CryptoZen", service: "research", contact: "test@example.com", locale: "en", consent: true });
    expect(payload).not.toHaveProperty("startedAt");
    expect(payload).not.toHaveProperty("website");
    expect(payload).not.toHaveProperty("ip");
    expect((await readInquiries())[0].syncStatus).toBe("synced");
  });

  it("rejects lookalike CRM domains before sending inquiry data", async () => {
    process.env.PEEK_CRM_SYNC_URL = "https://notpeekgeolab.com/api/leads";
    process.env.PEEK_CRM_SYNC_TOKEN = "secret";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await createInquiry(input());
    await syncPendingInquiries();
    expect(fetchMock).not.toHaveBeenCalled();
    const inquiry = (await readInquiries())[0];
    expect(inquiry.syncStatus).toBe("failed");
    expect(inquiry.lastError).toBe("CRM 同步地址不受支持");
  });

  it("records failures with retry metadata and succeeds on a later attempt", async () => {
    process.env.PEEK_CRM_SYNC_URL = "https://crm.peekgeolab.com/api/leads";
    process.env.PEEK_CRM_SYNC_TOKEN = "secret";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("failure", { status: 500 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await createInquiry(input());
    await syncPendingInquiries();
    let inquiry = (await readInquiries())[0];
    expect(inquiry.syncStatus).toBe("failed");
    expect(inquiry.syncAttempts).toBe(1);
    expect(inquiry.nextRetryAt).toBeTruthy();
    inquiry.nextRetryAt = new Date(Date.now() - 1000).toISOString();
    fs.writeFileSync(STORE, JSON.stringify([inquiry], null, 2));
    const result = await syncPendingInquiries();
    expect(result.synced).toBe(1);
    inquiry = (await readInquiries())[0];
    expect(inquiry.syncStatus).toBe("synced");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
