import { Tag } from "@/components/ui";
import type { Locale } from "@/lib/i18n";
import { workCoverAlt, workName, workSummary, workTags, type Work, type WorkStatus } from "@/lib/works";

export interface WorkCardLabels {
  status: Record<WorkStatus, string>;
  visit: string;
}

function coverText(work: Work, fallback: string): string {
  if (!work.url) return fallback;
  try {
    return new URL(work.url).host;
  } catch {
    return fallback;
  }
}

/** 作品卡：封面（16:10）+ 名称 + 一句话 + 状态与标签 + 外链 */
export default function WorkCard({ work, locale, labels }: { work: Work; locale: Locale; labels: WorkCardLabels }) {
  const name = workName(work, locale);

  return (
    <article className="work-card">
      {work.cover ? (
        <img
          className="work-card__cover"
          src={work.cover}
          alt={workCoverAlt(work, locale)}
          width={640}
          height={400}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div className="work-card__cover work-card__cover--text" aria-hidden="true">
          {coverText(work, name)}
        </div>
      )}
      <h3>{name}</h3>
      <p>{workSummary(work, locale)}</p>
      <div className="work-card__tags">
        <Tag tone={work.status === "live" ? "live" : "default"}>{labels.status[work.status]}</Tag>
        {workTags(work, locale).map((tag) => (
          <Tag key={tag}>{tag}</Tag>
        ))}
      </div>
      {work.url && (
        <div className="work-card__link">
          <a href={work.url} target="_blank" rel="noopener noreferrer">
            {labels.visit}
          </a>
        </div>
      )}
    </article>
  );
}
