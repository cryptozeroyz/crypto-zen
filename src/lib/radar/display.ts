import type { LeaderboardRow } from "@/lib/radar/queries";
import type { Locale } from "@/lib/i18n";

export function formatSnapshotTime(unixSeconds: number | null, locale: Locale): string {
  if (!unixSeconds) return "—";
  return `${new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(new Date(unixSeconds * 1000))} UTC+8`;
}

export function formatHeatChange(value: number | null, locale: Locale): string {
  if (value === null) return locale === "zh" ? "24 小时变化 —" : "24h change —";
  if (Math.abs(value) < 0.05) return locale === "zh" ? "24 小时持平" : "24h unchanged";
  const direction = value > 0
    ? locale === "zh" ? "上升" : "up"
    : locale === "zh" ? "下降" : "down";
  return locale === "zh"
    ? `24 小时${direction} ${Math.abs(value).toFixed(1)} 分`
    : `24h ${direction} ${Math.abs(value).toFixed(1)} pts`;
}

export function categoryLabel(category: string, locale: Locale): string {
  const labels: Record<string, [string, string]> = {
    ai: ["AI", "AI"],
    animal: ["动物", "Animals"],
    culture: ["文化", "Culture"],
    people: ["人物", "People"],
    infra: ["基础设施", "Infrastructure"],
    defi: ["DeFi", "DeFi"],
    gaming: ["游戏", "Gaming"],
  };
  return labels[category]?.[locale === "zh" ? 0 : 1] ?? category;
}

export function briefTitle(date: string, leader: LeaderboardRow | undefined, follower: LeaderboardRow | undefined, locale: Locale): string {
  if (!leader) return date;
  const leaderName = locale === "zh" ? leader.name_zh : leader.name_en;
  if (!follower) return `${date} · ${leaderName}${locale === "zh" ? "居首" : " leads"}`;
  const followerName = locale === "zh" ? follower.name_zh : follower.name_en;
  const rising = (follower.rankDelta24h ?? 0) > 0;
  if (locale === "zh") return `${date} · ${leaderName}居首，${followerName}${rising ? "升温" : "回落"}`;
  return `${date} · ${leaderName} leads, ${followerName} ${rising ? "rises" : "cools"}`;
}
