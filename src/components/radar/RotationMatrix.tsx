/**
 * RotationMatrix.tsx —— 叙事轮动矩阵（四象限气泡图）
 * X 轴：24h 热度动量（百分点，0 为中轴）；Y 轴：当前热度（0-100）；
 * 气泡大小：24h 成交量（sqrt 缩放）；颜色：所在象限。
 *   右上 热门/加速  左上 成熟/降速
 *   右下 新兴/加速  左下 低迷/降温
 * 纯 SVG 服务端渲染（零 JS），气泡可点击进详情，<title> 提供悬浮数据。
 */

import type { RotationRow } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

const W = 640;
const H = 460;
const PAD = { l: 46, r: 18, t: 34, b: 44 };

const QUAD = {
  hot: { tint: "var(--ui-up)", dot: "var(--ui-up)" },
  mature: { tint: "var(--ui-warn)", dot: "var(--ui-warn)" },
  emerging: { tint: "var(--ui-accent)", dot: "var(--ui-accent)" },
  cold: { tint: "var(--ui-mid)", dot: "var(--ui-mid)" },
} as const;

function fmtVol(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${Math.round(n)}`;
}

export default function RotationMatrix({
  rows,
  locale,
  t,
}: {
  rows: RotationRow[];
  locale: string;
  t: Dictionary;
}) {
  /* 有动量数据（≥24h 历史）的叙事才入图 */
  const pts = rows.filter((r) => r.d1 !== null);
  if (pts.length === 0) return null;

  const midX = PAD.l + (W - PAD.l - PAD.r) / 2;
  const midY = PAD.t + (H - PAD.t - PAD.b) / 2;

  /* 动量轴对称缩放：至少 ±10，避免早期小波动铺满全图 */
  const maxAbs = Math.max(10, ...pts.map((p) => Math.abs(p.d1 as number))) * 1.15;
  const x = (d1: number) => midX + (d1 / maxAbs) * ((W - PAD.l - PAD.r) / 2);
  /* 热度轴：0-100，50 为中轴（与象限语义一致） */
  const y = (heat: number) => PAD.t + (1 - heat / 100) * (H - PAD.t - PAD.b);

  const maxVol = Math.max(1, ...pts.map((p) => p.volume24h));
  const radius = (v: number) => 7 + 20 * Math.sqrt(v / maxVol);

  const quadOf = (p: RotationRow): keyof typeof QUAD =>
    (p.d1 as number) >= 0 ? (p.heat >= 50 ? "hot" : "emerging") : p.heat >= 50 ? "mature" : "cold";

  /* 大泡先画，小泡在上层不被遮挡 */
  const ordered = [...pts].sort((a, b) => b.volume24h - a.volume24h);

  /* 标签防重叠：按体积优先贪心放置，撞车的标签省略（气泡与悬浮提示仍在） */
  const placed: Array<{ x1: number; x2: number; y1: number; y2: number }> = [];
  const labelWidth = (text: string) =>
    [...text].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 13 : 7), 0);
  const tryPlaceLabel = (cx: number, cy: number, text: string): boolean => {
    const w = labelWidth(text);
    const box = { x1: cx - w / 2 - 2, x2: cx + w / 2 + 2, y1: cy - 13, y2: cy + 3 };
    if (placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1)) return false;
    placed.push(box);
    return true;
  };

  return (
    <section className="rd-section" aria-label={t.radar.rotationTitle}>
      <div className="rd-section__head">
        <div>
          <h2>{t.radar.rotationTitle}</h2>
        </div>
        <div className="rd-section__aside">{t.radar.rotationNote}</div>
      </div>
      <div className="rd-matrix">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.radar.rotationTitle}>
          {/* 象限底色 */}
          <rect x={PAD.l} y={PAD.t} width={midX - PAD.l} height={midY - PAD.t} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.mature.tint} 10%, transparent)` }} />
          <rect x={midX} y={PAD.t} width={W - PAD.r - midX} height={midY - PAD.t} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.hot.tint} 10%, transparent)` }} />
          <rect x={PAD.l} y={midY} width={midX - PAD.l} height={H - PAD.b - midY} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.cold.tint} 8%, transparent)` }} />
          <rect x={midX} y={midY} width={W - PAD.r - midX} height={H - PAD.b - midY} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.emerging.tint} 10%, transparent)` }} />

          {/* 中轴线 */}
          <line className="rd-axis-line" x1={midX} y1={PAD.t} x2={midX} y2={H - PAD.b} />
          <line className="rd-axis-line" x1={PAD.l} y1={midY} x2={W - PAD.r} y2={midY} />

          {/* 象限标签 */}
          <text className="rd-quad-label" x={PAD.l + 10} y={PAD.t + 20} style={{ fill: QUAD.mature.dot }}>{t.radar.quadMature}</text>
          <text className="rd-quad-label" x={W - PAD.r - 10} y={PAD.t + 20} style={{ fill: QUAD.hot.dot }} textAnchor="end">{t.radar.quadHot}</text>
          <text className="rd-quad-label" x={PAD.l + 10} y={H - PAD.b - 10} style={{ fill: QUAD.cold.dot }}>{t.radar.quadCold}</text>
          <text className="rd-quad-label" x={W - PAD.r - 10} y={H - PAD.b - 10} style={{ fill: QUAD.emerging.dot }} textAnchor="end">{t.radar.quadEmerging}</text>

          {/* 轴标题与刻度 */}
          <text className="rd-axis" x={midX} y={H - 10} textAnchor="middle">{t.radar.axisMomentum}</text>
          <text className="rd-axis" x={14} y={midY} textAnchor="middle" transform={`rotate(-90 14 ${midY})`}>
            {t.radar.axisHeat}
          </text>
          <text className="rd-tick" x={PAD.l - 6} y={y(100) + 4} textAnchor="end">100</text>
          <text className="rd-tick" x={PAD.l - 6} y={y(50) + 4} textAnchor="end">50</text>
          <text className="rd-tick" x={PAD.l - 6} y={y(0) + 4} textAnchor="end">0</text>
          <text className="rd-tick" x={midX} y={H - PAD.b + 16} textAnchor="middle">0</text>
          <text className="rd-tick" x={x(maxAbs / 1.15)} y={H - PAD.b + 16} textAnchor="middle">+{Math.round(maxAbs / 1.15)}</text>
          <text className="rd-tick" x={x(-maxAbs / 1.15)} y={H - PAD.b + 16} textAnchor="middle">-{Math.round(maxAbs / 1.15)}</text>

          {/* 气泡 */}
          {ordered.map((p) => {
            const cx = x(p.d1 as number);
            const cy = y(p.heat);
            const rr = radius(p.volume24h);
            const q = QUAD[quadOf(p)];
            const name = locale === "en" ? p.name_en : p.name_zh;
            const label = name.length > 14 ? name.slice(0, 13) + "…" : name;
            const showLabel = tryPlaceLabel(cx, cy + rr + 13, label);
            return (
              <a key={p.slug} href={`/${locale}/radar/narrative/${p.slug}`}>
                <title>{`${name} · ${locale === "en" ? "heat" : "热度"} ${p.heat.toFixed(1)} · 24h ${(p.d1 as number) >= 0 ? "+" : ""}${(p.d1 as number).toFixed(1)} · vol ${fmtVol(p.volume24h)}`}</title>
                <circle cx={cx} cy={cy} r={rr} style={{ fill: q.dot, fillOpacity: 0.28, stroke: q.dot }} strokeWidth="1.5" />
                {showLabel && (
                  <text className="rd-bubble-label" x={cx} y={cy + rr + 13} textAnchor="middle">
                    {label}
                  </text>
                )}
              </a>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
