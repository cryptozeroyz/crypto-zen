/**
 * briefs/opengraph-image.tsx —— 每日简报 OG 分享图（含最新一期日期）
 */

import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { loadOgFont, type OgFont } from "@/lib/og-fonts";
import { getBriefs } from "@/lib/radar/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "MemeRadar Daily Brief";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({ params }: { params: { locale: string } }) {
  const locale = params.locale === "en" ? "en" : "zh";
  const [regular, bold] = await Promise.all([loadOgFont(400), loadOgFont(700)]);
  const fonts = [regular, bold].filter((f): f is OgFont => f !== null);
  if (fonts.length === 0) return new Response("Font unavailable", { status: 500 });

  const latest = getBriefs(locale, 1)[0];
  const title = locale === "en" ? "Daily Narrative Brief" : "每日叙事简报";
  const sub =
    locale === "en"
      ? "One AI-written recap of crypto market narratives per day, grounded in on-chain data."
      : "每天一篇 AI 撰写的市场叙事综述，基于当日真实链上数据。";

  const svg = await satori(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#f6f3ee", color: "#2a2230", fontFamily: "NotoSansSC" }}>
        <div style={{ position: "absolute", left: 64, top: 64, width: 44, height: 44, borderLeft: "5px solid #ff5b3a", borderTop: "5px solid #ff5b3a" }} />
        <div style={{ position: "absolute", right: 64, bottom: 64, width: 44, height: 44, borderRight: "5px solid #ff5b3a", borderBottom: "5px solid #ff5b3a" }} />
        <div style={{ position: "absolute", left: 100, top: 130, display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 28, letterSpacing: 6, color: "#ff5b3a", fontWeight: 700 }}>MEMERADAR · DAILY</span>
          <span style={{ fontSize: 84, fontWeight: 700, color: "#5c2a52", marginTop: 18 }}>{title}</span>
          <span style={{ fontSize: 28, color: "#2a2230", marginTop: 26, maxWidth: 920, lineHeight: 1.6 }}>{sub}</span>
          {latest && (
            <span style={{ fontSize: 30, color: "#857a8a", marginTop: 44 }}>
              {locale === "en" ? "Latest issue: " : "最新一期："}
              {latest.brief_date}
            </span>
          )}
        </div>
        <span style={{ position: "absolute", right: 100, bottom: 78, fontSize: 24, color: "#857a8a" }}>cryptozen.fun/radar/briefs</span>
      </div>
    ),
    { width: 1200, height: 630, fonts }
  );

  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
