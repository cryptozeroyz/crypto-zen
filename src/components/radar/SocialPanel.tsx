/**
 * SocialPanel.tsx —— 叙事详情页「社交关注度」区块（V0.3 S4）
 * 分数（或 Collecting/N/A）+ 1h/24h/7d 提及 + 动量 + 广度 + 7 天走势 + 来源覆盖率 + 更新时间。
 */

import type { SocialDetail } from "@/lib/radar/queries";
import type { Dictionary } from "@/lib/i18n";
import Sparkline from "./Sparkline";

const PLATFORM_LABEL: Record<string, string> = {
  hackernews: "Hacker News",
  bluesky: "Bluesky",
  github: "GitHub",
  rss: "RSS",
  telegram: "Telegram",
};

export default function SocialPanel({
  social,
  locale,
  t,
}: {
  social: SocialDetail;
  locale: string;
  t: Dictionary;
}) {
  const sx = t.radar.social;
  const updatedMin = Math.max(0, Math.floor((Date.now() / 1000 - social.updatedAt) / 60));

  return (
    <section className="mt-6 rounded-xl border border-line bg-white/60 p-5 dark:bg-white/[0.03]" aria-label={sx.title}>
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="text-sm font-bold text-heading">{sx.title}</h2>
        {social.algo && <span className="font-mono text-[10px] text-muted">{social.algo}</span>}
        <span className="ml-auto text-[10px] text-muted">
          {updatedMin < 1 ? sx.justNow : `${updatedMin} ${sx.minAgo}`}
        </span>
      </div>

      {social.state === "collecting" ? (
        <p className="mt-3 rounded-lg border border-dashed border-line px-4 py-4 text-xs text-muted">
          {sx.collecting}（7d {social.mentions7d} {sx.mentionsUnit}）
        </p>
      ) : social.state === "n/a" || social.score === null ? (
        <p className="mt-3 rounded-lg border border-dashed border-line px-4 py-4 text-xs text-muted">{sx.na}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-lg border border-line/60 p-3">
              <p className="text-[10px] text-muted">{sx.score}</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-heading">{social.score.toFixed(1)}</p>
            </div>
            <div className="rounded-lg border border-line/60 p-3">
              <p className="text-[10px] text-muted">{sx.m1} / {sx.m24} / {sx.m7d}</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                {social.mentions1h} / {social.mentions24h} / {social.mentions7d}
              </p>
            </div>
            <div className="rounded-lg border border-line/60 p-3">
              <p className="text-[10px] text-muted">{sx.momentum}</p>
              <p className={`mt-0.5 text-sm font-bold tabular-nums ${(social.momentum24h ?? 0) >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                {social.momentum24h === null ? "—" : `${social.momentum24h >= 0 ? "+" : ""}${Math.round(social.momentum24h * 100)}%`}
              </p>
            </div>
            <div className="rounded-lg border border-line/60 p-3">
              <p className="text-[10px] text-muted">{sx.breadth}</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                {social.communities} {sx.communitiesUnit} · {social.platforms} {sx.platformsUnit}
              </p>
            </div>
            <div className="col-span-2 rounded-lg border border-line/60 p-3 sm:col-span-1">
              <p className="text-[10px] text-muted">{sx.trend}</p>
              <div className="mt-1"><Sparkline points={social.series} width={90} height={24} /></div>
            </div>
          </div>
          {/* 来源覆盖率 */}
          {social.coverage.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
              <span>{sx.coverage}:</span>
              {social.coverage.map((c) => (
                <span key={c.platform} className="flex items-center gap-1">
                  <span className={`inline-block h-1.5 w-1.5 rounded-full ${c.healthy ? "bg-emerald-500" : "bg-red-500"}`} aria-hidden />
                  {PLATFORM_LABEL[c.platform] ?? c.platform}（{c.mentions24h}）
                </span>
              ))}
              <span className="ml-auto">{sx.privacyNote}</span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
