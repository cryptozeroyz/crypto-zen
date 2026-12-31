import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kicker, PageIntro, TextLink } from "@/components/editorial/EditorialPrimitives";
import { getProjects } from "@/lib/commerce";
import { isLocale, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/siteConfig";

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale: Locale = isLocale(params.locale) ? params.locale : "zh";
  return {
    title: locale === "zh" ? "独立开发作品 · CryptoZen" : "Independent Projects · CryptoZen",
    description: locale === "zh"
      ? "CryptoZen、PEEK GEO LAB、MemeRadar 及后续独立项目的产品介绍、功能、状态与开发历程。"
      : "Product notes, features, release states and development history for CryptoZen, PEEK GEO LAB, MemeRadar and future independent projects.",
    alternates: { canonical: `/${locale}/projects`, languages: { zh: "/zh/projects", en: "/en/projects", "x-default": "/zh/projects" } },
  };
}

export default async function ProjectsPage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale: Locale = params.locale;
  const projects = await getProjects();
  const statusLabels = {
    live: locale === "zh" ? "正式发布" : "Live",
    beta: locale === "zh" ? "公开测试" : "Public beta",
    building: locale === "zh" ? "构建中" : "Building",
    archived: locale === "zh" ? "已归档" : "Archived",
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: locale === "zh" ? "CryptoZen 独立开发作品" : "CryptoZen Independent Projects",
    numberOfItems: projects.length,
    itemListElement: projects.map((project, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: project.name,
      description: locale === "zh" ? project.summary : project.summaryEn,
      url: project.url ? new URL(project.url, siteConfig.url).toString() : `${siteConfig.url}/${locale}/projects#${project.slug}`,
    })),
  };
  return (
    <div className="ed-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageIntro
        eyebrow="INDEPENDENT PROJECTS"
        title={locale === "zh" ? "独立开发作品" : "Independent projects"}
        lead={locale === "zh"
          ? "这里记录我真实参与构建的产品：解决什么问题、能做什么、当前状态，以及它们怎样一步步变成今天的样子。"
          : "A record of products I build: the problems they solve, current capabilities, release states and the path that brought them here."}
      />
      <section className="ed-section" aria-label={locale === "zh" ? "项目列表" : "Project list"}>
        {projects.map((project, index) => {
          const summary = locale === "zh" ? project.summary : project.summaryEn;
          const problem = locale === "zh" ? project.problem : project.problemEn;
          const features = locale === "zh" ? project.features : project.featuresEn;
          const tagline = locale === "zh" ? project.tagline : project.taglineEn;
          return (
            <article className="ed-project-row" key={project.slug} id={project.slug}>
              <div className="ed-project-index">{String(index + 1).padStart(2, "0")}</div>
              <div className="ed-project-body">
                <div className="ed-project-heading">
                  <div>
                    <Kicker>{statusLabels[project.status]}</Kicker>
                    <h2>{project.name}</h2>
                    <p className="ed-project-tagline">{tagline}</p>
                  </div>
                  {project.url ? (
                    <TextLink href={project.url} external={project.url.startsWith("https://")}>{locale === "zh" ? "访问项目 ↗" : "Visit project ↗"}</TextLink>
                  ) : (
                    <span className="ed-section-index">{locale === "zh" ? "待发布" : "To be announced"}</span>
                  )}
                </div>
                <p className="ed-project-summary">{summary}</p>
                <div className="ed-project-columns">
                  <section>
                    <h3>{locale === "zh" ? "解决的问题" : "Problem"}</h3>
                    <p>{problem}</p>
                  </section>
                  <section>
                    <h3>{locale === "zh" ? "主要功能" : "Capabilities"}</h3>
                    <ul>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                  </section>
                </div>
                <details className="ed-project-history">
                  <summary>{locale === "zh" ? "开发历程" : "Development history"}<span>{project.history.length}</span></summary>
                  {project.history.length > 0 ? (
                    <ol>
                      {project.history.map((entry) => (
                        <li key={`${entry.at}-${entry.title}`}>
                          <time>{entry.at}</time>
                          <div><strong>{locale === "zh" ? entry.title : entry.titleEn}</strong><p>{locale === "zh" ? entry.detail : entry.detailEn}</p></div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="ed-empty">{locale === "zh" ? "开发历程待补充。" : "Development history to be documented."}</p>
                  )}
                </details>
              </div>
            </article>
          );
        })}
      </section>
      <div className="ed-method-note">
        <span>{locale === "zh" ? "项目状态以实际发布情况为准；未发布能力会明确标注。" : "Project status reflects the actual release. Unreleased capabilities are labelled."}</span>
        <TextLink href={`/${locale}/work-with-me`}>{locale === "zh" ? "讨论新项目合作 →" : "Discuss a project →"}</TextLink>
      </div>
    </div>
  );
}
