"use client";

/**
 * RadarAdminTabs.tsx —— 后台 Radar 页的标签切换：管线状态 / 审核队列 / 叙事管理
 */

import { useState } from "react";
import RadarLogs from "./RadarLogs";
import RadarReview from "./RadarReview";
import RadarNarratives from "./RadarNarratives";
import RadarTokens from "./RadarTokens";
import RadarCompliance from "./RadarCompliance";

const TABS = [
  { key: "status", label: "管线状态" },
  { key: "review", label: "审核队列" },
  { key: "tokens", label: "代币管理" },
  { key: "narratives", label: "叙事管理" },
  { key: "compliance", label: "社交合规" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function RadarAdminTabs() {
  const [tab, setTab] = useState<TabKey>("status");
  return (
    <div>
      <div className="mb-6 flex gap-1 rounded-xl border border-line bg-black/[0.02] p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.key ? "bg-white text-heading shadow-sm" : "text-muted hover:text-heading"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "status" && <RadarLogs />}
      {tab === "review" && <RadarReview />}
      {tab === "tokens" && <RadarTokens />}
      {tab === "narratives" && <RadarNarratives />}
      {tab === "compliance" && <RadarCompliance />}
    </div>
  );
}
