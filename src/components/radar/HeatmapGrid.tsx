/**
 * HeatmapGrid.tsx —— 叙事热力图（批次 C）
 * 瓦片底色深浅 = 热度（0-100 → 珊瑚橙透明度），采集中/沉寂 = 灰。
 * 服务端渲染，无 JS；点击进详情。
 */

import Link from "next/link";
import type { LeaderboardRow } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

function tileStyle(heat: number, lifecycle: string): React.CSSProperties {
  if (lifecycle === "collecting" || lifecycle === "dormant" || heat <= 0) {
    return { background: "rgba(133,122,138,0.10)" };
  }
  const a = 0.08 + Math.min(1, heat / 100) * 0.72;
  return { background: `rgba(255,91,58,${a.toFixed(3)})` };
}

export default function HeatmapGrid({
  rows,
  locale,
  t,
}: {
  rows: LeaderboardRow[];
  locale: string;
  t: Dictionary;
}) {
  const data = rows.filter((r) => r.heat > 0).slice(0, 24);
  if (data.length === 0) return null;
  return (
    <section className="mt-8" aria-label={t.radar.heatmapTitle}>
      <h2 className="text-sm font-bold text-heading">{t.radar.heatmapTitle}</h2>
      <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
        {data.map((row) => {
          const dark = row.heat >= 55 && row.lifecycle !== "collecting";
          return (
            <Link
              key={row.slug}
              href={`/${locale}/radar/narrative/${row.slug}`}
              style={tileStyle(row.heat, row.lifecycle)}
              className={`flex flex-col justify-between rounded-lg p-2.5 transition-transform duration-200 hover:-translate-y-0.5 ${
                dark ? "text-white" : "text-heading"
              }`}
              title={`${locale === "en" ? row.name_en : row.name_zh} · ${row.heat.toFixed(1)}`}
            >
              <span className="line-clamp-2 text-[11px] font-medium leading-tight">
                {locale === "en" ? row.name_en : row.name_zh}
              </span>
              <span className={`mt-2 text-right font-mono text-sm font-bold tabular-nums ${dark ? "" : "text-accent-deep"}`}>
                {row.heat.toFixed(0)}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
