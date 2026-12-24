/**
 * MarketSocialMatrix.tsx —— Market × Social 四象限
 * X = 社交动量（24h 提及增长，截断 [-1,3]）；Y = 市场热度（0-100）；气泡 = 24h 提及量。
 *   左上 钱多话少（潜在早期）  右上 量价齐升
 *   左下 双冷                  右下 话多钱少（关注兑现中）
 * 仅社交状态 ok 的叙事入图（样本不足不硬画）。纯 SVG 服务端渲染。
 */

import type { MarketSocialRow } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";

const W = 640;
const H = 440;
const PAD = { l: 46, r: 18, t: 34, b: 44 };

const QUAD = {
  moneyFirst: { tint: "var(--ui-warn)", dot: "var(--ui-warn)" }, // 左上：钱多话少
  both: { tint: "var(--ui-up)", dot: "var(--ui-up)" },           // 右上：量价齐升
  cold: { tint: "var(--ui-mid)", dot: "var(--ui-mid)" },         // 左下：双冷
  talkFirst: { tint: "var(--ui-accent)", dot: "var(--ui-accent)" }, // 右下：话多钱少
} as const;

export default function MarketSocialMatrix({
  rows,
  locale,
  t,
}: {
  rows: MarketSocialRow[];
  locale: string;
  t: Dictionary;
}) {
  const pts = rows.filter((r) => r.momentum !== null);
  if (pts.length === 0) return null;

  const midX = PAD.l + (W - PAD.l - PAD.r) / 2;
  const midY = PAD.t + (H - PAD.t - PAD.b) / 2;
  const maxAbs = Math.max(0.5, ...pts.map((p) => Math.abs(p.momentum as number))) * 1.15;
  const x = (m: number) => midX + (m / maxAbs) * ((W - PAD.l - PAD.r) / 2);
  const y = (heat: number) => PAD.t + (1 - heat / 100) * (H - PAD.t - PAD.b);
  const maxM = Math.max(1, ...pts.map((p) => p.mentions24h));
  const radius = (v: number) => 7 + 18 * Math.sqrt(v / maxM);
  const quadOf = (p: MarketSocialRow): keyof typeof QUAD =>
    (p.momentum as number) >= 0 ? (p.heat >= 50 ? "both" : "talkFirst") : p.heat >= 50 ? "moneyFirst" : "cold";

  const ordered = [...pts].sort((a, b) => b.mentions24h - a.mentions24h);
  const placed: Array<{ x1: number; x2: number; y1: number; y2: number }> = [];
  const labelWidth = (text: string) => [...text].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 13 : 7), 0);
  const tryPlace = (cx: number, cy: number, text: string): boolean => {
    const w = labelWidth(text);
    const box = { x1: cx - w / 2 - 2, x2: cx + w / 2 + 2, y1: cy - 13, y2: cy + 3 };
    if (placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1)) return false;
    placed.push(box);
    return true;
  };

  const ms = t.radar.social;

  return (
    <section className="rd-section" aria-label={ms.matrixTitle}>
      <div className="rd-section__head">
        <div>
          <h2>{ms.matrixTitle}</h2>
        </div>
        <div className="rd-section__aside">{ms.matrixNote}</div>
      </div>
      <div className="rd-matrix">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ms.matrixTitle}>
          <rect x={PAD.l} y={PAD.t} width={midX - PAD.l} height={midY - PAD.t} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.moneyFirst.tint} 10%, transparent)` }} />
          <rect x={midX} y={PAD.t} width={W - PAD.r - midX} height={midY - PAD.t} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.both.tint} 10%, transparent)` }} />
          <rect x={PAD.l} y={midY} width={midX - PAD.l} height={H - PAD.b - midY} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.cold.tint} 8%, transparent)` }} />
          <rect x={midX} y={midY} width={W - PAD.r - midX} height={H - PAD.b - midY} rx="6" style={{ fill: `color-mix(in srgb, ${QUAD.talkFirst.tint} 10%, transparent)` }} />
          <line className="rd-axis-line" x1={midX} y1={PAD.t} x2={midX} y2={H - PAD.b} />
          <line className="rd-axis-line" x1={PAD.l} y1={midY} x2={W - PAD.r} y2={midY} />
          <text className="rd-quad-label" x={PAD.l + 10} y={PAD.t + 20} style={{ fill: QUAD.moneyFirst.dot }}>{ms.quadMoneyFirst}</text>
          <text className="rd-quad-label" x={W - PAD.r - 10} y={PAD.t + 20} style={{ fill: QUAD.both.dot }} textAnchor="end">{ms.quadBoth}</text>
          <text className="rd-quad-label" x={PAD.l + 10} y={H - PAD.b - 10} style={{ fill: QUAD.cold.dot }}>{ms.quadCold}</text>
          <text className="rd-quad-label" x={W - PAD.r - 10} y={H - PAD.b - 10} style={{ fill: QUAD.talkFirst.dot }} textAnchor="end">{ms.quadTalkFirst}</text>
          <text className="rd-axis" x={midX} y={H - 10} textAnchor="middle">{ms.axisSocial}</text>
          <text className="rd-axis" x={14} y={midY} textAnchor="middle" transform={`rotate(-90 14 ${midY})`}>{ms.axisHeat}</text>
          <text className="rd-tick" x={PAD.l - 6} y={y(100) + 4} textAnchor="end">100</text>
          <text className="rd-tick" x={PAD.l - 6} y={y(50) + 4} textAnchor="end">50</text>
          <text className="rd-tick" x={PAD.l - 6} y={y(0) + 4} textAnchor="end">0</text>
          {ordered.map((p) => {
            const cx = x(p.momentum as number);
            const cy = y(p.heat);
            const rr = radius(p.mentions24h);
            const q = QUAD[quadOf(p)];
            const name = locale === "en" ? p.name_en : p.name_zh;
            const label = name.length > 14 ? name.slice(0, 13) + "…" : name;
            const show = tryPlace(cx, cy + rr + 13, label);
            return (
              <a key={p.slug} href={`/${locale}/radar/narrative/${p.slug}`}>
                <title>{`${name} · heat ${p.heat.toFixed(1)} · ${ms.momentum} ${(p.momentum as number) >= 0 ? "+" : ""}${Math.round((p.momentum as number) * 100)}% · 24h ${p.mentions24h}`}</title>
                <circle cx={cx} cy={cy} r={rr} style={{ fill: q.dot, fillOpacity: 0.28, stroke: q.dot }} strokeWidth="1.5" />
                {show && (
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
