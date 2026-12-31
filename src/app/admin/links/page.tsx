import type { Metadata } from "next";
import Container from "@/components/Container";
import ResourceManager from "@/components/admin/ResourceManager";
import { requireAdmin } from "@/lib/adminGuard";
import { getResources } from "@/lib/commerce";

export const metadata: Metadata = { title: "运营资源管理" };
export const dynamic = "force-dynamic";

export default async function AdminLinksPage() {
  requireAdmin();
  const resources = await getResources({ includeUnpublished: true });
  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-2xl font-bold tracking-tight text-heading">运营资源管理</h1>
      <p className="mt-1 text-xs text-muted">模板、研究框架、检查清单、推荐链接及授权状态管理。</p>
      <div className="mt-8"><ResourceManager initialResources={resources} /></div>
    </Container>
  );
}
