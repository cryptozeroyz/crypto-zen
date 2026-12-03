/**
 * RotationMatrix.tsx —— 叙事轮动矩阵（四象限气泡图，批次 C 定稿形态）
 * X 轴：24h 热度动量（百分点，0 为中轴）；Y 轴：当前热度（0-100）；
 * 气泡大小：24h 成交量（sqrt 缩放）；颜色：所在象限。
 *   右上 热门/加速（绿）  左上 成熟/降速（橙）
 *   右下 新兴/加速（蓝）  左下 低迷/降温（灰）
 * 纯 SVG 服务端渲染（零 JS），气泡可点击进详情，<title> 提供悬浮数据。
 */

import type { RotationRow } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

const W = 640;
const H = 460;
const PAD = { l: 46, r: 18, t: 34, b: 44 };

const QUAD = {
  hot: { fill: "rgba(5,150,105,0.10)", dot: "#059669" },
  mature: { fill: "rgba(217,119,6,0.10)", dot: "#d97706" },
  emerging: { fill: "rgba(2,132,199,0.10)", dot: "#0284c7" },
  cold: { fill: "rgba(133,122,138,0.08)", dot: "#857a8a" },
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
    [...text].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 11 : 6), 0);
  const tryPlaceLabel = (cx: number, cy: number, text: string): boolean => {
    const w = labelWidth(text);
    const box = { x1: cx - w / 2 - 2, x2: cx + w / 2 + 2, y1: cy - 12, y2: cy + 3 };
    if (placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1)) return false;
    placed.push(box);
    return true;
  };

  return (
    <section className="mt-10" aria-label={t.radar.rotationTitle}>
      <h2 className="text-sm font-bold text-heading">{t.radar.rotationTitle}</h2>
      <p className="mt-1 text-[11px] text-muted">{t.radar.rotationNote}</p>
      <div className="mt-3 rounded-xl border border-line bg-white/60 p-3 dark:bg-white/[0.03]">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t.radar.rotationTitle}>
          {/* 象限底色 */}
          <rect x={PAD.l} y={PAD.t} width={midX - PAD.l} height={midY - PAD.t} fill={QUAD.mature.fill} rx="6" />
          <rect x={midX} y={PAD.t} width={W - PAD.r - midX} height={midY - PAD.t} fill={QUAD.hot.fill} rx="6" />
          <rect x={PAD.l} y={midY} width={midX - PAD.l} height={H - PAD.b - midY} fill={QUAD.cold.fill} rx="6" />
          <rect x={midX} y={midY} width={W - PAD.r - midX} height={H - PAD.b - midY} fill={QUAD.emerging.fill} rx="6" />

          {/* 中轴线 */}
          <line x1={midX} y1={PAD.t} x2={midX} y2={H - PAD.b} stroke="rgba(42,34,48,0.18)" strokeWidth="1" />
          <line x1={PAD.l} y1={midY} x2={W - PAD.r} y2={midY} stroke="rgba(42,34,48,0.18)" strokeWidth="1" />

          {/* 象限标签 */}
          <text x={PAD.l + 10} y={PAD.t + 18} fontSize="12" fontWeight="700" fill={QUAD.mature.dot}>{t.radar.quadMature}</text>
          <text x={W - PAD.r - 10} y={PAD.t + 18} fontSize="12" fontWeight="700" fill={QUAD.hot.dot} textAnchor="end">{t.radar.quadHot}</text>
          <text x={PAD.l + 10} y={H - PAD.b - 10} fontSize="12" fontWeight="700" fill={QUAD.cold.dot}>{t.radar.quadCold}</text>
          <text x={W - PAD.r - 10} y={H - PAD.b - 10} fontSize="12" fontWeight="700" fill={QUAD.emerging.dot} textAnchor="end">{t.radar.quadEmerging}</text>

          {/* 轴标题与刻度 */}
          <text x={midX} y={H - 10} fontSize="11" fill="#857a8a" textAnchor="middle">{t.radar.axisMomentum}</text>
          <text x={14} y={midY} fontSize="11" fill="#857a8a" textAnchor="middle" transform={`rotate(-90 14 ${midY})`}>
            {t.radar.axisHeat}
          </text>
          <text x={PAD.l - 6} y={y(100) + 4} fontSize="9" fill="#857a8a" textAnchor="end">100</text>
          <text x={PAD.l - 6} y={y(50) + 4} fontSize="9" fill="#857a8a" textAnchor="end">50</text>
          <text x={PAD.l - 6} y={y(0) + 4} fontSize="9" fill="#857a8a" textAnchor="end">0</text>
          <text x={midX} y={H - PAD.b + 14} fontSize="9" fill="#857a8a" textAnchor="middle">0</text>
          <text x={x(maxAbs / 1.15)} y={H - PAD.b + 14} fontSize="9" fill="#857a8a" textAnchor="middle">+{Math.round(maxAbs / 1.15)}</text>
          <text x={x(-maxAbs / 1.15)} y={H - PAD.b + 14} fontSize="9" fill="#857a8a" textAnchor="middle">-{Math.round(maxAbs / 1.15)}</text>

          {/* 气泡 */}
          {ordered.map((p) => {
            const cx = x(p.d1 as number);
            const cy = y(p.heat);
            const rr = radius(p.volume24h);
            const q = QUAD[quadOf(p)];
            const name = locale === "en" ? p.name_en : p.name_zh;
            const label = name.length > 14 ? name.slice(0, 13) + "…" : name;
            const showLabel = tryPlaceLabel(cx, cy + rr + 12, label);
            return (
              <a key={p.slug} href={`/${locale}/radar/narrative/${p.slug}`}>
                <title>{`${name} · ${locale === "en" ? "heat" : "热度"} ${p.heat.toFixed(1)} · 24h ${(p.d1 as number) >= 0 ? "+" : ""}${(p.d1 as number).toFixed(1)} · vol ${fmtVol(p.volume24h)}`}</title>
                <circle cx={cx} cy={cy} r={rr} fill={q.dot} fillOpacity="0.28" stroke={q.dot} strokeWidth="1.5" />
                {showLabel && (
                  <text
                    x={cx}
                    y={cy + rr + 12}
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#2a2230"
                    textAnchor="middle"
                    style={{ pointerEvents: "none" }}
                  >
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
