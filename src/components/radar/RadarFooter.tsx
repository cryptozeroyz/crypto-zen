/**
 * RadarFooter.tsx —— Radar 页面统一的数据署名与免责声明（E-E-A-T 验收项）
 */

import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

export default function RadarFooter({
  locale,
  t,
  updatedAt,
}: {
  locale: string;
  t: Dictionary;
  /** 数据更新时间（unix 秒），可选 */
  updatedAt?: number | null;
}) {
  const r = t.radar;
  let updated = "";
  if (updatedAt) {
    const ageSec = Math.max(0, Math.floor(Date.now() / 1000) - updatedAt);
    updated =
      ageSec < 90
        ? ` · ${r.updatedJustNow}`
        : ageSec < 5400
          ? ` · ${Math.round(ageSec / 60)} ${r.updatedMinAgo}`
          : ` · ${Math.round(ageSec / 3600)} ${r.updatedHourAgo}`;
  }
  return (
    <div className="rd-footer">
      <p>
        {r.attribution}
        {updated}
        {" · "}
        <Link href={`/${locale}/radar/methodology`}>
          {r.methodology.title}
        </Link>
      </p>
      <p>{r.nfa}</p>
    </div>
  );
}
