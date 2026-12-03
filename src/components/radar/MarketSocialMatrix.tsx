/**
 * MarketSocialMatrix.tsx —— Market × Social 四象限（V0.3 S4）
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
  moneyFirst: { fill: "rgba(217,119,6,0.10)", dot: "#d97706" }, // 左上：钱多话少
  both: { fill: "rgba(5,150,105,0.10)", dot: "#059669" },       // 右上：量价齐升
  cold: { fill: "rgba(133,122,138,0.08)", dot: "#857a8a" },     // 左下：双冷
  talkFirst: { fill: "rgba(2,132,199,0.10)", dot: "#0284c7" },  // 右下：话多钱少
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
  const labelWidth = (text: string) => [...text].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 11 : 6), 0);
  const tryPlace = (cx: number, cy: number, text: string): boolean => {
    const w = labelWidth(text);
    const box = { x1: cx - w / 2 - 2, x2: cx + w / 2 + 2, y1: cy - 12, y2: cy + 3 };
    if (placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1)) return false;
    placed.push(box);
    return true;
  };

  const ms = t.radar.social;

  return (
    <section className="mt-10" aria-label={ms.matrixTitle}>
      <h2 className="text-sm font-bold text-heading">{ms.matrixTitle}</h2>
      <p className="mt-1 text-[11px] text-muted">{ms.matrixNote}</p>
      <div className="mt-3 rounded-xl border border-line bg-white/60 p-3 dark:bg-white/[0.03]">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ms.matrixTitle}>
          <rect x={PAD.l} y={PAD.t} width={midX - PAD.l} height={midY - PAD.t} fill={QUAD.moneyFirst.fill} rx="6" />
          <rect x={midX} y={PAD.t} width={W - PAD.r - midX} height={midY - PAD.t} fill={QUAD.both.fill} rx="6" />
          <rect x={PAD.l} y={midY} width={midX - PAD.l} height={H - PAD.b - midY} fill={QUAD.cold.fill} rx="6" />
          <rect x={midX} y={midY} width={W - PAD.r - midX} height={H - PAD.b - midY} fill={QUAD.talkFirst.fill} rx="6" />
          <line x1={midX} y1={PAD.t} x2={midX} y2={H - PAD.b} stroke="rgba(42,34,48,0.18)" strokeWidth="1" />
          <line x1={PAD.l} y1={midY} x2={W - PAD.r} y2={midY} stroke="rgba(42,34,48,0.18)" strokeWidth="1" />
          <text x={PAD.l + 10} y={PAD.t + 18} fontSize="12" fontWeight="700" fill={QUAD.moneyFirst.dot}>{ms.quadMoneyFirst}</text>
          <text x={W - PAD.r - 10} y={PAD.t + 18} fontSize="12" fontWeight="700" fill={QUAD.both.dot} textAnchor="end">{ms.quadBoth}</text>
          <text x={PAD.l + 10} y={H - PAD.b - 10} fontSize="12" fontWeight="700" fill={QUAD.cold.dot}>{ms.quadCold}</text>
          <text x={W - PAD.r - 10} y={H - PAD.b - 10} fontSize="12" fontWeight="700" fill={QUAD.talkFirst.dot} textAnchor="end">{ms.quadTalkFirst}</text>
          <text x={midX} y={H - 10} fontSize="11" fill="#857a8a" textAnchor="middle">{ms.axisSocial}</text>
          <text x={14} y={midY} fontSize="11" fill="#857a8a" textAnchor="middle" transform={`rotate(-90 14 ${midY})`}>{ms.axisHeat}</text>
          <text x={PAD.l - 6} y={y(100) + 4} fontSize="9" fill="#857a8a" textAnchor="end">100</text>
          <text x={PAD.l - 6} y={y(50) + 4} fontSize="9" fill="#857a8a" textAnchor="end">50</text>
          <text x={PAD.l - 6} y={y(0) + 4} fontSize="9" fill="#857a8a" textAnchor="end">0</text>
          {ordered.map((p) => {
            const cx = x(p.momentum as number);
            const cy = y(p.heat);
            const rr = radius(p.mentions24h);
            const q = QUAD[quadOf(p)];
            const name = locale === "en" ? p.name_en : p.name_zh;
            const label = name.length > 14 ? name.slice(0, 13) + "…" : name;
            const show = tryPlace(cx, cy + rr + 12, label);
            return (
              <a key={p.slug} href={`/${locale}/radar/narrative/${p.slug}`}>
                <title>{`${name} · heat ${p.heat.toFixed(1)} · ${ms.momentum} ${(p.momentum as number) >= 0 ? "+" : ""}${Math.round((p.momentum as number) * 100)}% · 24h ${p.mentions24h}`}</title>
                <circle cx={cx} cy={cy} r={rr} fill={q.dot} fillOpacity="0.28" stroke={q.dot} strokeWidth="1.5" />
                {show && (
                  <text x={cx} y={cy + rr + 12} fontSize="10.5" fontWeight="600" fill="#2a2230" textAnchor="middle" style={{ pointerEvents: "none" }}>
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
