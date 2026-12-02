"use client";

/**
 * HeatChart.tsx —— 叙事热度历史曲线（lightweight-charts 面积图）
 * 数据由服务端页面注入（已抽稀到 ≤500 点），时间轴按 UTC+8 显示（与主站 K 线一致）。
 */

import { useEffect, useRef } from "react";
import { createChart, type UTCTimestamp } from "lightweight-charts";

const TZ_SHIFT = 8 * 3600;

export default function HeatChart({
  series,
  ariaLabel,
}: {
  series: { t: number; heat: number }[];
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || series.length === 0) return;
    const dark = document.documentElement.classList.contains("dark");
    const chart = createChart(el, {
      layout: {
        background: { color: "transparent" },
        textColor: dark ? "#a89fb0" : "#857a8a",
        fontSize: 10,
        fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
      },
      grid: {
        vertLines: { color: dark ? "rgba(232,226,234,.06)" : "rgba(42,34,48,.06)" },
        horzLines: { color: dark ? "rgba(232,226,234,.06)" : "rgba(42,34,48,.06)" },
      },
      rightPriceScale: { borderColor: dark ? "rgba(232,226,234,.12)" : "rgba(42,34,48,.12)" },
      timeScale: {
        borderColor: dark ? "rgba(232,226,234,.12)" : "rgba(42,34,48,.12)",
        timeVisible: false,
      },
      width: el.clientWidth,
      height: 240,
    });
    const area = chart.addAreaSeries({
      lineColor: "#ff5b3a",
      topColor: "rgba(255,91,58,.25)",
      bottomColor: "rgba(255,91,58,.02)",
      lineWidth: 2,
    });
    area.setData(series.map((p) => ({ time: (p.t + TZ_SHIFT) as UTCTimestamp, value: p.heat })));
    area.applyOptions({
      autoscaleInfoProvider: () => ({
        priceRange: { minValue: 0, maxValue: Math.max(20, ...series.map((p) => p.heat)) * 1.1 },
      }),
    });
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => chart.applyOptions({ width: el.clientWidth }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [series]);

  if (series.length < 2) return null;
  return <div ref={containerRef} className="w-full" style={{ height: 240 }} role="img" aria-label={ariaLabel} />;
}
