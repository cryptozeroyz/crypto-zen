/**
 * narrative/[slug]/opengraph-image.tsx —— 每个叙事独立的 OG 分享图
 * 实时读库渲染：叙事名 + 当前热度 + 生命周期 + 24h 量。库不可用时回退通用卡。
 */

import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { loadOgFont, type OgFont } from "@/lib/og-fonts";
import { getNarrativeDetail } from "@/lib/radar/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "MemeRadar narrative";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LC_COLOR: Record<string, string> = {
  collecting: "#857a8a",
  emerging: "#059669",
  heating: "#d97706",
  peaking: "#dc2626",
  cooling: "#0284c7",
  dormant: "#857a8a",
};

export default async function OgImage({ params }: { params: { locale: string; slug: string } }) {
  const locale = params.locale === "en" ? "en" : "zh";
  const [regular, bold] = await Promise.all([loadOgFont(400), loadOgFont(700)]);
  const fonts = [regular, bold].filter((f): f is OgFont => f !== null);
  if (fonts.length === 0) return new Response("Font unavailable", { status: 500 });

  const d = getNarrativeDetail(params.slug);
  const name = d ? (locale === "en" ? d.name_en : d.name_zh) : "MemeRadar";
  const lcLabel: Record<string, { en: string; zh: string }> = {
    collecting: { en: "COLLECTING", zh: "采集中" },
    emerging: { en: "EMERGING", zh: "萌芽" },
    heating: { en: "HEATING", zh: "升温" },
    peaking: { en: "PEAKING", zh: "爆发" },
    cooling: { en: "COOLING", zh: "退潮" },
    dormant: { en: "DORMANT", zh: "沉寂" },
  };
  const lc = d?.lifecycle ?? "emerging";
  const heat = d ? d.heat.toFixed(1) : "—";
  const vol = d && d.volume24h >= 1e6 ? `$${(d.volume24h / 1e6).toFixed(1)}M` : d && d.volume24h >= 1e3 ? `$${(d.volume24h / 1e3).toFixed(0)}K` : "—";

  const svg = await satori(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#f6f3ee", color: "#2a2230", fontFamily: "NotoSansSC" }}>
        <div style={{ position: "absolute", left: 64, top: 64, width: 44, height: 44, borderLeft: "5px solid #ff5b3a", borderTop: "5px solid #ff5b3a" }} />
        <div style={{ position: "absolute", right: 64, bottom: 64, width: 44, height: 44, borderRight: "5px solid #ff5b3a", borderBottom: "5px solid #ff5b3a" }} />
        <div style={{ position: "absolute", left: 100, top: 110, display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 26, letterSpacing: 6, color: "#ff5b3a", fontWeight: 700 }}>MEMERADAR · NARRATIVE</span>
          <span style={{ fontSize: name.length > 18 ? 64 : 84, fontWeight: 700, color: "#5c2a52", marginTop: 18, maxWidth: 980 }}>{name}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 40 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 22, color: "#857a8a" }}>{locale === "en" ? "HEAT SCORE" : "热度分"}</span>
              <span style={{ fontSize: 88, fontWeight: 700, color: "#2a2230", lineHeight: 1.1 }}>{heat}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <span style={{ fontSize: 26, fontWeight: 700, color: LC_COLOR[lc] ?? "#857a8a", border: `3px solid ${LC_COLOR[lc] ?? "#857a8a"}`, borderRadius: 999, padding: "6px 22px" }}>
                {lcLabel[lc]?.[locale] ?? lc}
              </span>
              <span style={{ fontSize: 22, color: "#857a8a" }}>
                {locale === "en" ? "24h volume " : "24h 成交量 "}{vol}
              </span>
            </div>
          </div>
        </div>
        <span style={{ position: "absolute", right: 100, bottom: 78, fontSize: 24, color: "#857a8a" }}>cryptozen.fun/radar</span>
      </div>
    ),
    { width: 1200, height: 630, fonts }
  );

  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=600, stale-while-revalidate=300" },
  });
}
