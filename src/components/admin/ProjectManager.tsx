"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Project } from "@/lib/commerce";

const inputClass = "w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-heading outline-none placeholder:text-muted focus:border-accent";

function historyText(project?: Project) {
  return (project?.history ?? []).map((entry) => `${entry.at}|${entry.title}|${entry.titleEn}|${entry.detail}|${entry.detailEn}`).join("\n");
}

export default function ProjectManager({ initialProjects }: { initialProjects: Project[] }) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [editing, setEditing] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [taglineEn, setTaglineEn] = useState("");
  const [summary, setSummary] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [problem, setProblem] = useState("");
  const [problemEn, setProblemEn] = useState("");
  const [features, setFeatures] = useState("");
  const [featuresEn, setFeaturesEn] = useState("");
  const [status, setStatus] = useState<Project["status"]>("building");
  const [url, setUrl] = useState("");
  const [history, setHistory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setEditing(null);
    setSlug("");
    setName("");
    setTagline("");
    setTaglineEn("");
    setSummary("");
    setSummaryEn("");
    setProblem("");
    setProblemEn("");
    setFeatures("");
    setFeaturesEn("");
    setStatus("building");
    setUrl("");
    setHistory("");
  };

  const edit = (project: Project) => {
    setEditing(project.slug);
    setSlug(project.slug);
    setName(project.name);
    setTagline(project.tagline);
    setTaglineEn(project.taglineEn);
    setSummary(project.summary);
    setSummaryEn(project.summaryEn);
    setProblem(project.problem);
    setProblemEn(project.problemEn);
    setFeatures(project.features.join("\n"));
    setFeaturesEn(project.featuresEn.join("\n"));
    setStatus(project.status);
    setUrl(project.url);
    setHistory(historyText(project));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (project: Project) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(project),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message ?? "保存失败");
      setProjects((current) => {
        const exists = current.some((item) => item.slug === project.slug);
        const next = exists ? current.map((item) => item.slug === project.slug ? project : item) : [...current, project];
        return next.sort((a, b) => a.order - b.order);
      });
      reset();
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "保存失败");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const current = projects.find((item) => item.slug === editing);
    const project: Project = {
      slug: slug.trim(),
      name: name.trim(),
      tagline: tagline.trim(),
      taglineEn: taglineEn.trim(),
      summary: summary.trim(),
      summaryEn: summaryEn.trim(),
      problem: problem.trim(),
      problemEn: problemEn.trim(),
      features: features.split("\n").map((item) => item.trim()).filter(Boolean),
      featuresEn: featuresEn.split("\n").map((item) => item.trim()).filter(Boolean),
      status,
      url: url.trim(),
      history: history.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
        const [at = "", title = "", titleEn = "", detail = "", detailEn = ""] = line.split("|");
        return { at, title, titleEn, detail, detailEn };
      }),
      order: current?.order ?? projects.length,
      published: current?.published ?? true,
    };
    await save(project);
  };

  const move = async (project: Project, direction: -1 | 1) => {
    const index = projects.findIndex((item) => item.slug === project.slug);
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;
    const next = [...projects];
    [next[index], next[target]] = [next[target], next[index]];
    const reordered = next.map((item, order) => ({ ...item, order }));
    setProjects(reordered);
    setBusy(true);
    setError("");
    try {
      for (const item of [reordered[index], reordered[target]]) {
        const response = await fetch("/api/admin/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.message ?? "排序保存失败");
      }
      router.refresh();
    } catch (error) {
      setProjects(projects);
      setError(error instanceof Error ? error.message : "排序保存失败");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (project: Project) => {
    await save({ ...project, published: !project.published });
  };

  const remove = async (project: Project) => {
    if (!window.confirm(`确定删除「${project.name}」吗？`)) return;
    const response = await fetch("/api/admin/projects", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: project.slug }),
    });
    if (response.ok) {
      setProjects((current) => current.filter((item) => item.slug !== project.slug));
      router.refresh();
    } else {
      const data = await response.json().catch(() => null);
      setError(data?.message ?? "删除失败");
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="grid gap-4 border border-line bg-paper p-5 sm:grid-cols-2">
        <h2 className="sm:col-span-2 text-lg font-semibold text-heading">{editing ? "编辑项目" : "新增项目"}</h2>
        <label className="text-sm text-muted">Slug（唯一英文标识）<input required pattern="[a-z0-9][a-z0-9-]{1,60}" value={slug} onChange={(event) => setSlug(event.target.value)} className={`${inputClass} mt-1 font-mono`} placeholder="my-project" /></label>
        <label className="text-sm text-muted">项目名称<input required value={name} onChange={(event) => setName(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">中文短标题<input required value={tagline} onChange={(event) => setTagline(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">英文短标题<input required value={taglineEn} onChange={(event) => setTaglineEn(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">中文介绍<textarea required rows={3} value={summary} onChange={(event) => setSummary(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">英文介绍<textarea required rows={3} value={summaryEn} onChange={(event) => setSummaryEn(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">解决的问题（中文）<textarea required rows={3} value={problem} onChange={(event) => setProblem(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">Problem (English)<textarea required rows={3} value={problemEn} onChange={(event) => setProblemEn(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">功能（中文，每行一项）<textarea required rows={4} value={features} onChange={(event) => setFeatures(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">Features (English, one per line)<textarea required rows={4} value={featuresEn} onChange={(event) => setFeaturesEn(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">状态<select value={status} onChange={(event) => setStatus(event.target.value as Project["status"])} className={`${inputClass} mt-1`}><option value="live">正式发布</option><option value="beta">公开测试</option><option value="building">构建中</option><option value="archived">已归档</option></select></label>
        <label className="text-sm text-muted">访问地址（站内 /path 或 https://）<input value={url} onChange={(event) => setUrl(event.target.value)} className={`${inputClass} mt-1 font-mono`} placeholder="/zh/radar 或 https://example.com" /></label>
        <label className="sm:col-span-2 text-sm text-muted">开发历程（每行：日期|中文标题|英文标题|中文说明|英文说明）<textarea rows={4} value={history} onChange={(event) => setHistory(event.target.value)} className={`${inputClass} mt-1 font-mono text-xs`} placeholder="2026-12-17|首次发布|Initial release|完成首版|First release" /></label>
        <div className="flex gap-3 sm:col-span-2">
          <button disabled={busy} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white" type="submit">{busy ? "保存中…" : "保存项目"}</button>
          {editing && <button type="button" onClick={reset} className="rounded-lg border border-line px-4 py-2 text-sm text-muted">取消编辑</button>}
        </div>
        {error && <p className="sm:col-span-2 text-sm text-red-600">{error}</p>}
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-heading">项目排序与上下架</h2>
        {projects.map((project, index) => (
          <article key={project.slug} className="flex flex-wrap items-center gap-3 border-b border-line py-3 text-sm">
            <strong className="min-w-0 flex-1 text-heading">{project.name}<span className="ml-2 font-mono text-xs font-normal text-muted">{project.slug}</span></strong>
            <span className="text-xs text-muted">{project.status} · {project.published ? "已上架" : "已下架"}</span>
            <button type="button" disabled={busy || index === 0} onClick={() => void move(project, -1)} className="rounded border border-line px-2 py-1 text-xs text-muted">上移</button>
            <button type="button" disabled={busy || index === projects.length - 1} onClick={() => void move(project, 1)} className="rounded border border-line px-2 py-1 text-xs text-muted">下移</button>
            <button type="button" onClick={() => edit(project)} className="rounded border border-line px-2 py-1 text-xs text-muted">编辑</button>
            <button type="button" onClick={() => void toggle(project)} className="rounded border border-line px-2 py-1 text-xs text-muted">{project.published ? "下架" : "上架"}</button>
            <button type="button" onClick={() => void remove(project)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-600">删除</button>
          </article>
        ))}
      </section>
    </div>
  );
}
