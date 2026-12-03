/**
 * CoverageBar.tsx —— 数据覆盖状态条（批次 C）
 * 追踪规模（代币/叙事）+ 最近更新时间 + 各数据源健康点。
 */

import type { CoverageStats } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

const SOURCE_ORDER = ["dex-feeds", "dex-quotes", "gecko-trending", "classify", "heat"] as const;
const SOURCE_LABEL: Record<string, string> = {
  "dex-feeds": "DexScreener",
  "dex-quotes": "Quotes",
  "gecko-trending": "GeckoTerminal",
  classify: "AI",
  heat: "Engine",
};

export default function CoverageBar({ stats, t }: { stats: CoverageStats; t: Dictionary }) {
  const r = t.radar.coverage;
  const ageMin =
    stats.lastOkIngestAt === null ? null : Math.max(0, Math.floor((Date.now() / 1000 - stats.lastOkIngestAt) / 60));
  const healthy = ageMin !== null && ageMin < 20;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-line bg-black/[0.02] px-4 py-2.5 text-[11px] text-muted dark:bg-white/[0.03]">
      <span className="flex items-center gap-1.5">
        <span className={`inline-block h-2 w-2 rounded-full ${healthy ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden />
        {ageMin === null ? r.never : ageMin < 1 ? r.justNow : `${ageMin} ${r.minAgo}`}
      </span>
      <span className="tabular-nums">
        {r.tracking.replace("{t}", String(stats.tokens)).replace("{n}", String(stats.narratives))}
      </span>
      <span className="flex items-center gap-2.5">
        {SOURCE_ORDER.filter((k) => k in stats.sources).map((k) => (
          <span key={k} className="flex items-center gap-1" title={`${SOURCE_LABEL[k]}: ${stats.sources[k] ? "OK" : "FAIL"}`}>
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${stats.sources[k] ? "bg-emerald-500" : "bg-red-500"}`} aria-hidden />
            {SOURCE_LABEL[k]}
          </span>
        ))}
      </span>
    </div>
  );
}
