import type { Metadata } from "next";
import Container from "@/components/Container";
import ProjectManager from "@/components/admin/ProjectManager";
import { requireAdmin } from "@/lib/adminGuard";
import { getProjects } from "@/lib/commerce";

export const metadata: Metadata = { title: "独立开发作品管理" };
export const dynamic = "force-dynamic";

export default async function AdminProjectsPage() {
  requireAdmin();
  const projects = await getProjects({ includeUnpublished: true });
  return (
    <Container size="site" className="py-8">
      <h1 className="text-2xl font-bold text-heading">独立开发作品</h1>
      <p className="mt-1 text-sm text-muted">新增、编辑、排序及上下架，前台同步中英文内容。</p>
      <div className="mt-6"><ProjectManager initialProjects={projects} /></div>
    </Container>
  );
}
