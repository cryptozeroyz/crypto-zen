/**
 * SocialPanel.tsx —— 叙事详情页「社交关注度」区块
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
    <section className="rd-panel" aria-label={sx.title}>
      <div className="rd-panel__head">
        <h2>{sx.title}</h2>
        {social.algo && <span className="ui-mono">{social.algo}</span>}
        <span className="rd-panel__updated">
          {updatedMin < 1 ? sx.justNow : `${updatedMin} ${sx.minAgo}`}
        </span>
      </div>

      {social.state === "collecting" ? (
        <p className="rd-dashed">
          {sx.collecting}（7d {social.mentions7d} {sx.mentionsUnit}）
        </p>
      ) : social.state === "n/a" || social.score === null ? (
        <p className="rd-dashed">{sx.na}</p>
      ) : (
        <>
          <div className="rd-panel__grid">
            <div className="rd-cell">
              <p>{sx.score}</p>
              <p>{social.score.toFixed(1)}</p>
            </div>
            <div className="rd-cell">
              <p>{sx.m1} / {sx.m24} / {sx.m7d}</p>
              <p>
                {social.mentions1h} / {social.mentions24h} / {social.mentions7d}
              </p>
            </div>
            <div className="rd-cell">
              <p>{sx.momentum}</p>
              <p className={(social.momentum24h ?? 0) >= 0 ? "rd-up" : "rd-down"}>
                {social.momentum24h === null ? "—" : `${social.momentum24h >= 0 ? "+" : ""}${Math.round(social.momentum24h * 100)}%`}
              </p>
            </div>
            <div className="rd-cell">
              <p>{sx.breadth}</p>
              <p>
                {social.communities} {sx.communitiesUnit} · {social.platforms} {sx.platformsUnit}
              </p>
            </div>
            <div className="rd-cell">
              <p>{sx.trend}</p>
              <div style={{ marginTop: 6 }}><Sparkline points={social.series} width={90} height={24} /></div>
            </div>
          </div>
          {/* 来源覆盖率 */}
          {social.coverage.length > 0 && (
            <div className="rd-coverage">
              <span>{sx.coverage}:</span>
              {social.coverage.map((c) => (
                <span key={c.platform}>
                  <span className={c.healthy ? "rd-coverage__dot rd-coverage__dot--ok" : "rd-coverage__dot"} aria-hidden />
                  {PLATFORM_LABEL[c.platform] ?? c.platform}（{c.mentions24h}）
                </span>
              ))}
              <span className="rd-coverage__note">{sx.privacyNote}</span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
