import { describe, expect, it } from "vitest";
import { getProjects, getResources } from "@/lib/commerce";

describe("commercial content", () => {
  it("exposes real projects with status, features and history", async () => {
    const projects = await getProjects();
    expect(projects.map((project) => project.slug)).toEqual(expect.arrayContaining(["cryptozen", "peek-geo-lab", "memeradar", "xiaoman-letters", "future-independent-project"]));
    for (const project of projects) {
      expect(project.summary.length).toBeGreaterThan(10);
      expect(project.summaryEn.length).toBeGreaterThan(10);
      expect(project.features.length).toBeGreaterThan(0);
      expect(project.featuresEn.length).toBeGreaterThan(0);
      expect(project.url === "" || project.url.startsWith("/") || project.url.startsWith("https://")).toBe(true);
    }
  });

  it("keeps legacy resources and adds licensed operational templates", async () => {
    const resources = await getResources();
    expect(resources.some((item) => item.title === "方程式新闻")).toBe(true);
    expect(resources.some((item) => item.id === "web3-research-framework")).toBe(true);
    expect(resources.some((item) => item.id === "product-launch-checklist")).toBe(true);
    expect(resources.some((item) => item.id === "prd-template")).toBe(true);
    expect(resources.some((item) => item.id === "event-planning-template")).toBe(true);
    expect(resources.some((item) => item.id === "seo-geo-resource-kit")).toBe(true);
    for (const item of resources) {
      expect(["free", "contact"]).toContain(item.license);
      expect(["download", "copy", "external", "contact"]).toContain(item.delivery);
    }
  });
});
