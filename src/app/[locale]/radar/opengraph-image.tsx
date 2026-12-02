/**
 * radar/opengraph-image.tsx —— MemeRadar 区块 OG 分享图（1200×630）
 * /radar、/radar/methodology、/radar/briefs 继承此图；叙事详情页有自己的 OG。
 */

import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { loadOgFont, type OgFont } from "@/lib/og-fonts";

export const runtime = "nodejs";
export const alt = "MemeRadar — Meme Narrative Heat Rankings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({ params }: { params: { locale: string } }) {
  const locale = params.locale === "en" ? "en" : "zh";
  const [regular, bold] = await Promise.all([loadOgFont(400), loadOgFont(700)]);
  const fonts = [regular, bold].filter((f): f is OgFont => f !== null);
  if (fonts.length === 0) return new Response("Font unavailable", { status: 500 });

  const title = locale === "en" ? "Meme Narrative Heat Rankings" : "Meme 叙事热度榜";
  const tagline =
    locale === "en"
      ? "Live heat scores, lifecycle stages and 15-minute on-chain data for the narratives crypto is betting on."
      : "市场正在用真金白银投票的叙事：实时热度分、生命周期阶段，数据每 15 分钟更新。";

  const svg = await satori(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#f6f3ee", color: "#2a2230", fontFamily: "NotoSansSC" }}>
        <div style={{ position: "absolute", left: 64, top: 64, width: 44, height: 44, borderLeft: "5px solid #ff5b3a", borderTop: "5px solid #ff5b3a" }} />
        <div style={{ position: "absolute", right: 64, bottom: 64, width: 44, height: 44, borderRight: "5px solid #ff5b3a", borderBottom: "5px solid #ff5b3a" }} />
        <div style={{ position: "absolute", left: 100, top: 120, display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 28, letterSpacing: 6, color: "#ff5b3a", fontWeight: 700 }}>MEMERADAR · BY CRYPTOZEN</span>
          <span style={{ fontSize: 76, fontWeight: 700, color: "#5c2a52", marginTop: 20 }}>{title}</span>
          <span style={{ fontSize: 28, color: "#2a2230", marginTop: 28, maxWidth: 940, lineHeight: 1.6 }}>{tagline}</span>
          {/* 热度条装饰 */}
          <div style={{ display: "flex", alignItems: "flex-end", gap: 14, marginTop: 46 }}>
            {[36, 58, 44, 82, 66, 95, 52].map((h, i) => (
              <div key={i} style={{ width: 34, height: h, background: i === 5 ? "#ff5b3a" : "rgba(92,42,82,.28)", borderRadius: 6 }} />
            ))}
          </div>
        </div>
        <span style={{ position: "absolute", right: 100, bottom: 78, fontSize: 24, color: "#857a8a" }}>cryptozen.fun/radar</span>
      </div>
    ),
    { width: 1200, height: 630, fonts }
  );

  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
