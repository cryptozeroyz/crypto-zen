import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteResource, getResources, saveResource } from "@/lib/commerce";

const storage = vi.hoisted(() => ({ files: new Map<string, string>() }));

vi.mock("@/lib/storage", () => ({
  readTextFile: vi.fn(async (path: string) => storage.files.get(path) ?? null),
  readTextFileCached: vi.fn(async (path: string) => storage.files.get(path) ?? null),
  saveTextFile: vi.fn(async (path: string, content: string) => { storage.files.set(path, content); }),
}));

beforeEach(() => {
  storage.files.clear();
  storage.files.set("content/links.json", JSON.stringify([{
    title: "Legacy resource",
    url: "https://example.com/resource",
    type: "tool",
    comment: "Original description",
    tags: ["legacy"],
    addedAt: "2026-12-01",
  }]));
});

describe("commercial resource persistence", () => {
  it("lets current edits override legacy records and deletes the old record", async () => {
    const initial = await getResources({ includeUnpublished: true });
    const legacy = initial.find((item) => item.title === "Legacy resource");
    expect(legacy).toBeDefined();
    if (!legacy) return;

    await saveResource({ ...legacy, comment: "Updated description", published: false });
    const edited = (await getResources({ includeUnpublished: true })).find((item) => item.id === legacy.id);
    expect(edited?.comment).toBe("Updated description");
    expect(edited?.published).toBe(false);

    await deleteResource(legacy.id);
    expect((await getResources({ includeUnpublished: true })).some((item) => item.id === legacy.id)).toBe(false);
  });

  it("keeps a seeded resource deleted after the first write", async () => {
    await deleteResource("web3-research-framework");
    const resources = await getResources({ includeUnpublished: true });
    expect(resources.some((item) => item.id === "web3-research-framework")).toBe(false);
    expect(resources.some((item) => item.id === "product-launch-checklist")).toBe(true);
  });
});
