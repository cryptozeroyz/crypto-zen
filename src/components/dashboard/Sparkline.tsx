export default function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return <span className="tr-sparkline-empty">—</span>;
  const width = 72;
  const height = 30;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values.map((value, index) => {
    const x = index / (values.length - 1) * width;
    const y = height - 3 - (value - min) / range * (height - 7);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
  const rising = values[values.length - 1] >= values[0];

  return (
    <svg className={`tr-sparkline${rising ? " rising" : " falling"}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <polyline points={`0,${height} ${points} ${width},${height}`} className="tr-sparkline-area" />
      <polyline points={points} className="tr-sparkline-line" />
    </svg>
  );
}
