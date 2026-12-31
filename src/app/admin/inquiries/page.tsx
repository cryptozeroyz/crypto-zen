import type { Metadata } from "next";
import Container from "@/components/Container";
import InquiryManager from "@/components/admin/InquiryManager";
import { requireAdmin } from "@/lib/adminGuard";
import { isCrmConfigured, readInquiries } from "@/lib/inquiry-store";

export const metadata: Metadata = { title: "合作线索管理" };
export const dynamic = "force-dynamic";

export default async function AdminInquiriesPage() {
  requireAdmin();
  const inquiries = await readInquiries();
  return (
    <Container size="site" className="py-8">
      <h1 className="text-2xl font-bold text-heading">合作线索</h1>
      <p className="mt-1 text-sm text-muted">仅用于商务咨询的必要信息。线索来源统一为 CryptoZen，不与研究数据混合。</p>
      <div className="mt-6"><InquiryManager initialInquiries={inquiries} crmConfigured={isCrmConfigured()} /></div>
    </Container>
  );
}
