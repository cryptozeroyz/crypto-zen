/**
 * DexChart.tsx —— DexScreener 嵌入式 K 线
 * 传入交易对页面链接（如 https://dexscreener.com/ethereum/0x…），
 * 自动拼接 embed 参数以 iframe 嵌入。数据来自 DexScreener 第三方服务。
 */

interface DexChartProps {
  url: string;
  title: string;
  liveLabel: string;
}

export default function DexChart({ url, title, liveLabel }: DexChartProps) {
  const embedUrl = url.includes("embed=1")
    ? url
    : `${url}${url.includes("?") ? "&" : "?"}embed=1&theme=light&chartTheme=light&trades=0`;

  return (
    <figure className="article-chart">
      <figcaption className="article-chart__head">
        <span>{liveLabel}</span>
        <a href={url} target="_blank" rel="noopener noreferrer">
          DexScreener ↗
        </a>
      </figcaption>
      <iframe src={embedUrl} title={`${title} — DexScreener`} loading="lazy" />
    </figure>
  );
}
