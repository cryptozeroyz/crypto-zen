/**
 * admin/radar —— MemeRadar 管理（管线状态 / 审核队列 / 叙事管理）
 */

import type { Metadata } from "next";
import Container from "@/components/Container";
import RadarAdminTabs from "@/components/admin/RadarAdminTabs";
import { requireAdmin } from "@/lib/adminGuard";

export const metadata: Metadata = { title: "Radar 管理" };

export const dynamic = "force-dynamic";

export default async function AdminRadarPage() {
  requireAdmin();

  return (
    <Container className="py-10 sm:py-14">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-heading">Radar 管理</h1>
        <p className="mt-1 text-xs text-muted">
          数据源：DexScreener · GeckoTerminal（Data by CoinGecko）· 分类：DeepSeek。
          管线状态每 30 秒自动刷新。
        </p>
      </div>
      <div className="mt-8">
        <RadarAdminTabs />
      </div>
    </Container>
  );
}
