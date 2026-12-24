/**
 * Sparkline.tsx —— 排行榜行内 7 天热度迷你走势（纯 SVG，服务端可渲染，零 JS）
 */

export default function Sparkline({
  points,
  width = 64,
  height = 22,
}: {
  points: number[];
  width?: number;
  height?: number;
}) {
  if (points.length < 2) return <span className="inline-block" style={{ width, height }} aria-hidden />;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = width / (points.length - 1);
  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(height - 2 - ((p - min) / span) * (height - 4)).toFixed(1)}`)
    .join(" ");
  const rising = points[points.length - 1] >= points[0];
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className="inline-block align-middle"
    >
      <path
        d={path}
        fill="none"
        style={{ stroke: rising ? "var(--ui-up)" : "var(--ui-down)" }}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}
