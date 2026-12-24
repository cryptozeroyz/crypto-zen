"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/posts";

/**
 * 文章目录：桌面端左侧常驻（sticky），窄屏折叠成 <details>。
 * 用 IntersectionObserver 高亮当前所在小节。
 */
export default function ArticleToc({ items, label, countLabel }: { items: TocItem[]; label: string; countLabel: string }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(max-width: 900px)").matches) setOpen(false);
  }, []);

  useEffect(() => {
    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActive(visible[0].target.id);
      },
      { rootMargin: "-88px 0px -70% 0px", threshold: 0 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <details
      className="article-toc"
      open={open}
      onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}
    >
      <summary>
        {label}
        <span>{countLabel}</span>
      </summary>
      <ul>
        {items.map((item) => (
          <li key={item.id} data-depth={item.depth}>
            <a href={`#${item.id}`} data-active={item.id === active} onClick={() => setActive(item.id)}>
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
