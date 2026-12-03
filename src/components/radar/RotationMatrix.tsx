/**
 * RotationMatrix.tsx —— 叙事轮动矩阵（批次 C）
 * 行 = Top 叙事；列 = 24h / 3d / 7d 热度变化（百分点），红绿底色深浅表幅度。
 * 历史不足显示 —（数据积累期正常）。
 */

import Link from "next/link";
import type { RotationRow } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

function cellCls(v: number | null): string {
  if (v === null) return "text-muted";
  if (v >= 10) return "bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold";
  if (v >= 3) return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  if (v <= -10) return "bg-red-500/25 text-red-700 dark:text-red-300 font-bold";
  if (v <= -3) return "bg-red-500/10 text-red-600 dark:text-red-400";
  return "text-muted";
}

const fmt = (v: number | null) => (v === null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}`);

export default function RotationMatrix({
  rows,
  locale,
  t,
}: {
  rows: RotationRow[];
  locale: string;
  t: Dictionary;
}) {
  if (rows.length === 0) return null;
  return (
    <section className="mt-10" aria-label={t.radar.rotationTitle}>
      <h2 className="text-sm font-bold text-heading">{t.radar.rotationTitle}</h2>
      <p className="mt-1 text-[11px] text-muted">{t.radar.rotationNote}</p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="bg-black/[0.03] text-muted dark:bg-white/[0.04]">
            <tr>
              <th className="px-3 py-2 font-medium">{t.radar.colNarrative}</th>
              <th className="px-3 py-2 text-right font-medium">{t.radar.colHeat}</th>
              <th className="px-3 py-2 text-right font-medium">24h</th>
              <th className="px-3 py-2 text-right font-medium">3d</th>
              <th className="px-3 py-2 text-right font-medium">7d</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.slug} className="border-t border-line/60">
                <td className="px-3 py-2">
                  <Link href={`/${locale}/radar/narrative/${row.slug}`} className="font-medium text-heading hover:text-accent">
                    {locale === "en" ? row.name_en : row.name_zh}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-heading">{row.heat.toFixed(1)}</td>
                {[row.d1, row.d3, row.d7].map((v, i) => (
                  <td key={i} className={`px-3 py-2 text-right font-mono tabular-nums ${cellCls(v)}`}>
                    {fmt(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
