"use client";

/**
 * HeatChart.tsx —— 叙事热度历史曲线（lightweight-charts 面积图）
 * 数据由服务端页面注入（已抽稀到 ≤500 点），时间轴按 UTC+8 显示（与主站 K 线一致）。
 * 配色取自 tokens.css 的 --ui-* 变量。
 */

import { useEffect, useRef } from "react";
import { createChart, type UTCTimestamp } from "lightweight-charts";

const TZ_SHIFT = 8 * 3600;

function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    text: pick("--ui-soft", "#8C8A83"),
    line: pick("--ui-line", "#E7E5DF"),
    accent: pick("--ui-accent", "#002FA7"),
  };
}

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
    const palette = readPalette();
    const chart = createChart(el, {
      layout: {
        background: { color: "transparent" },
        textColor: palette.text,
        fontSize: 12,
        fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
      },
      grid: {
        vertLines: { color: palette.line },
        horzLines: { color: palette.line },
      },
      rightPriceScale: { borderColor: palette.line },
      timeScale: {
        borderColor: palette.line,
        timeVisible: false,
      },
      width: el.clientWidth,
      height: 240,
    });
    const area = chart.addAreaSeries({
      lineColor: palette.accent,
      topColor: `color-mix(in srgb, ${palette.accent} 25%, transparent)`,
      bottomColor: `color-mix(in srgb, ${palette.accent} 2%, transparent)`,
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
