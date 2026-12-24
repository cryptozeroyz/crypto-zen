/**
 * HeatmapGrid.tsx —— 叙事热力图
 * 瓦片底色深浅 = 热度（0-100 → 强调色透明度），采集中/沉寂 = 无底色；底部细条长度同样表示热度。
 * 服务端渲染，无 JS；点击进详情。
 */

import Link from "next/link";
import type { CSSProperties } from "react";
import type { LeaderboardRow } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

/** 底色透明度 6%→32%：只做深浅提示，文字始终用墨色保证对比度 */
function tileStyle(heat: number, lifecycle: string): CSSProperties {
  if (lifecycle === "collecting" || lifecycle === "dormant" || heat <= 0) {
    return { "--tile-tint": "0%" } as CSSProperties;
  }
  const tint = 6 + Math.min(1, heat / 100) * 26;
  return { "--tile-tint": `${tint.toFixed(1)}%` } as CSSProperties;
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
    <section className="rd-section" aria-label={t.radar.heatmapTitle}>
      <div className="rd-section__head">
        <div>
          <h2>{t.radar.heatmapTitle}</h2>
        </div>
      </div>
      <div className="rd-heatmap">
        {data.map((row) => (
          <Link
            key={row.slug}
            href={`/${locale}/radar/narrative/${row.slug}`}
            style={tileStyle(row.heat, row.lifecycle)}
            className="rd-tile"
            title={`${locale === "en" ? row.name_en : row.name_zh} · ${row.heat.toFixed(1)}`}
          >
            <span className="rd-tile__name">
              {locale === "en" ? row.name_en : row.name_zh}
            </span>
            <span>
              <span className="rd-tile__heat">{row.heat.toFixed(0)}</span>
              <span className="rd-tile__bar" style={{ width: `${Math.max(0, Math.min(100, row.heat))}%` }} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
