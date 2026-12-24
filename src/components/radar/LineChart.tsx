/**
 * LineChart.tsx —— 榜首叙事近 7 天热度走势（纯 SVG，服务端渲染）
 */

export default function LineChart({ values, label }: { values: number[]; label: string }) {
  const safe = values.length > 1 ? values : [0, 0];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = max - min || 1;
  const points = safe.map((value, index) => {
    const x = index / (safe.length - 1) * 1000;
    const y = 125 - (value - min) / range * 100;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const end = points.split(" ").at(-1)?.split(",").map(Number) ?? [1000, 75];
  return (
    <svg className="rd-line-chart" viewBox="0 0 1000 150" preserveAspectRatio="none" role="img" aria-label={label}>
      <path className="grid" d="M0 30H1000M0 75H1000M0 120H1000" />
      <polyline className="series" points={points} />
      <circle className="end" cx={end[0]} cy={end[1]} r="4" />
    </svg>
  );
}
