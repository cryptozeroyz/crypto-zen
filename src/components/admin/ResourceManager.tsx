"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Resource } from "@/lib/commerce";

const inputClass = "w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-heading outline-none placeholder:text-muted focus:border-accent";

export default function ResourceManager({ initialResources }: { initialResources: Resource[] }) {
  const router = useRouter();
  const [resources, setResources] = useState(initialResources);
  const [editing, setEditing] = useState<string | null>(null);
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<Resource["type"]>("file");
  const [category, setCategory] = useState<Resource["category"]>("template");
  const [comment, setComment] = useState("");
  const [commentEn, setCommentEn] = useState("");
  const [tags, setTags] = useState("");
  const [copyText, setCopyText] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [license, setLicense] = useState<Resource["license"]>("free");
  const [delivery, setDelivery] = useState<Resource["delivery"]>("copy");
  const [accessNote, setAccessNote] = useState("");
  const [accessNoteEn, setAccessNoteEn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setEditing(null);
    setId("");
    setTitle("");
    setTitleEn("");
    setUrl("");
    setType("file");
    setCategory("template");
    setComment("");
    setCommentEn("");
    setTags("");
    setCopyText("");
    setFileUrl("");
    setLicense("free");
    setDelivery("copy");
    setAccessNote("");
    setAccessNoteEn("");
  };

  const edit = (item: Resource) => {
    setEditing(item.id);
    setId(item.id);
    setTitle(item.title);
    setTitleEn(item.titleEn ?? "");
    setUrl(item.url);
    setType(item.type);
    setCategory(item.category);
    setComment(item.comment);
    setCommentEn(item.commentEn ?? "");
    setTags(item.tags.join(", "));
    setCopyText(item.copyText ?? "");
    setFileUrl(item.fileUrl ?? "");
    setLicense(item.license);
    setDelivery(item.delivery);
    setAccessNote(item.accessNote ?? "");
    setAccessNoteEn(item.accessNoteEn ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (item: Resource) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/resources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message ?? "保存失败");
      setResources((current) => {
        const exists = current.some((entry) => entry.id === item.id);
        const next = exists ? current.map((entry) => entry.id === item.id ? item : entry) : [...current, item];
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
    const current = resources.find((item) => item.id === editing);
    await save({
      id: id.trim(),
      title: title.trim(),
      titleEn: titleEn.trim() || undefined,
      url: url.trim(),
      type,
      category,
      comment: comment.trim(),
      commentEn: commentEn.trim() || undefined,
      tags: tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean),
      copyText: copyText.trim() || undefined,
      fileUrl: fileUrl.trim() || undefined,
      addedAt: current?.addedAt ?? new Date().toISOString().slice(0, 10),
      license,
      delivery,
      accessNote: accessNote.trim() || undefined,
      accessNoteEn: accessNoteEn.trim() || undefined,
      order: current?.order ?? resources.length,
      published: current?.published ?? true,
    });
  };

  const toggle = async (item: Resource) => save({ ...item, published: !item.published });

  const move = async (item: Resource, direction: -1 | 1) => {
    const index = resources.findIndex((entry) => entry.id === item.id);
    const target = index + direction;
    if (target < 0 || target >= resources.length) return;
    const next = [...resources];
    [next[index], next[target]] = [next[target], next[index]];
    const reordered = next.map((entry, order) => ({ ...entry, order }));
    setResources(reordered);
    setBusy(true);
    setError("");
    try {
      for (const entry of [reordered[index], reordered[target]]) {
        const response = await fetch("/api/admin/resources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry) });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.message ?? "排序保存失败");
      }
      router.refresh();
    } catch (error) {
      setResources(resources);
      setError(error instanceof Error ? error.message : "排序保存失败");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: Resource) => {
    if (!window.confirm(`确定删除「${item.title}」吗？`)) return;
    const response = await fetch("/api/admin/resources", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }) });
    if (response.ok) {
      setResources((current) => current.filter((entry) => entry.id !== item.id));
      router.refresh();
    } else {
      const data = await response.json().catch(() => null);
      setError(data?.message ?? "删除失败");
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="grid gap-4 border border-line bg-paper p-5 sm:grid-cols-2">
        <h2 className="sm:col-span-2 text-lg font-semibold text-heading">{editing ? "编辑资源" : "新增资源"}</h2>
        <label className="text-sm text-muted">资源 ID<input required value={id} onChange={(event) => setId(event.target.value)} className={`${inputClass} mt-1 font-mono`} placeholder="launch-checklist" /></label>
        <label className="text-sm text-muted">交付方式<select value={delivery} onChange={(event) => setDelivery(event.target.value as Resource["delivery"])} className={`${inputClass} mt-1`}><option value="copy">复制文本</option><option value="download">文件下载</option><option value="external">外部链接</option><option value="contact">商务咨询</option></select></label>
        <label className="text-sm text-muted">中文标题<input required value={title} onChange={(event) => setTitle(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">英文标题（可选）<input value={titleEn} onChange={(event) => setTitleEn(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">资源地址（可空，站内或 HTTPS）<input value={url} onChange={(event) => setUrl(event.target.value)} className={`${inputClass} mt-1 font-mono`} /></label>
        <label className="text-sm text-muted">文件地址（可选，/uploads/...）<input value={fileUrl} onChange={(event) => setFileUrl(event.target.value)} className={`${inputClass} mt-1 font-mono`} /></label>
        <label className="text-sm text-muted">类型<select value={type} onChange={(event) => setType(event.target.value as Resource["type"])} className={`${inputClass} mt-1`}><option value="file">资料</option><option value="tool">工具</option><option value="book">图书</option><option value="goods">物品</option></select></label>
        <label className="text-sm text-muted">分类<select value={category} onChange={(event) => setCategory(event.target.value as Resource["category"])} className={`${inputClass} mt-1`}><option value="template">运营模板</option><option value="research">研究框架</option><option value="checklist">检查清单</option><option value="seo-geo">SEO / GEO</option><option value="general">其他资源</option></select></label>
        <label className="text-sm text-muted">中文说明<textarea required rows={3} value={comment} onChange={(event) => setComment(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">英文说明（可选）<textarea rows={3} value={commentEn} onChange={(event) => setCommentEn(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">标签（逗号分隔）<input value={tags} onChange={(event) => setTags(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm text-muted">授权状态<select value={license} onChange={(event) => setLicense(event.target.value as Resource["license"])} className={`${inputClass} mt-1`}><option value="free">免费获取</option><option value="contact">商务咨询</option></select></label>
        <label className="text-sm text-muted">中文获取说明<input value={accessNote} onChange={(event) => setAccessNote(event.target.value)} className={`${inputClass} mt-1`} placeholder="免费复制使用" /></label>
        <label className="text-sm text-muted">英文获取说明<input value={accessNoteEn} onChange={(event) => setAccessNoteEn(event.target.value)} className={`${inputClass} mt-1`} placeholder="Free to copy" /></label>
        <label className="sm:col-span-2 text-sm text-muted">可复制内容<textarea rows={6} value={copyText} onChange={(event) => setCopyText(event.target.value)} className={`${inputClass} mt-1 font-mono text-xs`} placeholder="# 模板标题\n\n1. …" /></label>
        <div className="flex gap-3 sm:col-span-2">
          <button disabled={busy} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white" type="submit">{busy ? "保存中…" : "保存资源"}</button>
          {editing && <button type="button" onClick={reset} className="rounded-lg border border-line px-4 py-2 text-sm text-muted">取消编辑</button>}
        </div>
        {error && <p className="sm:col-span-2 text-sm text-red-600">{error}</p>}
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-heading">资源排序与上下架</h2>
        {resources.map((item, index) => (
          <article key={item.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3 text-sm">
            <strong className="min-w-0 flex-1 text-heading">{item.title}<span className="ml-2 font-mono text-xs font-normal text-muted">{item.id}</span></strong>
            <span className="text-xs text-muted">{item.license} · {item.published ? "已上架" : "已下架"}</span>
            <button type="button" disabled={busy || index === 0} onClick={() => void move(item, -1)} className="rounded border border-line px-2 py-1 text-xs text-muted">上移</button>
            <button type="button" disabled={busy || index === resources.length - 1} onClick={() => void move(item, 1)} className="rounded border border-line px-2 py-1 text-xs text-muted">下移</button>
            <button type="button" onClick={() => edit(item)} className="rounded border border-line px-2 py-1 text-xs text-muted">编辑</button>
            <button type="button" onClick={() => void toggle(item)} className="rounded border border-line px-2 py-1 text-xs text-muted">{item.published ? "下架" : "上架"}</button>
            <button type="button" onClick={() => void remove(item)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-600">删除</button>
          </article>
        ))}
      </section>
    </div>
  );
}
