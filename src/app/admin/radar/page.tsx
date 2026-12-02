/**
 * admin/radar —— MemeRadar 数据管线状态（阶段 1：采集日志）
 */

import type { Metadata } from "next";
import Container from "@/components/Container";
import RadarLogs from "@/components/admin/RadarLogs";
import { requireAdmin } from "@/lib/adminGuard";

export const metadata: Metadata = { title: "Radar 数据管线" };

export const dynamic = "force-dynamic";

export default async function AdminRadarPage() {
  requireAdmin();

  return (
    <Container className="py-10 sm:py-14">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-heading">Radar 数据管线</h1>
        <p className="mt-1 text-xs text-muted">
          MemeRadar 的采集健康状态与日志。数据源：DexScreener · GeckoTerminal（Data by
          CoinGecko）。页面每 30 秒自动刷新。
        </p>
      </div>
      <div className="mt-8">
        <RadarLogs />
      </div>
    </Container>
  );
}
