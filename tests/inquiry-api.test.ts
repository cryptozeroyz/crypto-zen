import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { POST } from "@/app/api/market/route";

const STORE = path.join(process.cwd(), "data", "test-inquiries-api.json");

function request(requestId: string) {
  return new Request("http://localhost/api/market?type=inquiry", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
    body: JSON.stringify({
      requestId,
      service: "geo",
      name: "API User",
      contact: "api@example.com",
      message: "A valid GEO consultation",
      locale: "en",
      consent: true,
      startedAt: Date.now() - 5000,
      website: "",
    }),
  });
}

beforeEach(() => {
  process.env.INQUIRY_DB_PATH = STORE;
  delete process.env.PEEK_CRM_SYNC_URL;
  delete process.env.PEEK_CRM_SYNC_TOKEN;
  if (fs.existsSync(STORE)) fs.unlinkSync(STORE);
});

afterEach(() => {
  if (fs.existsSync(STORE)) fs.unlinkSync(STORE);
});

describe("inquiry API", () => {
  it("accepts an inquiry and returns the same id for a repeated requestId", async () => {
    const first = await POST(request("api-repeat-1234"));
    const second = await POST(request("api-repeat-1234"));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const a = await first.json();
    const b = await second.json();
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(b.duplicate).toBe(true);
    expect(b.id).toBe(a.id);
    expect(first.headers.get("set-cookie")).toBeNull();
    expect(second.headers.get("set-cookie")).toBeNull();
  });
});
