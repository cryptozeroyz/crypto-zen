"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchEntry, SearchEntryType } from "@/lib/search";

export interface SearchDialogLabels {
  placeholder: string;
  empty: string;
  hint: string;
  close: string;
  groups: Record<SearchEntryType, string>;
}

const TYPE_ORDER: SearchEntryType[] = ["work", "post", "call"];

function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}

export default function SearchDialog({
  open,
  onClose,
  entries,
  labels,
}: {
  open: boolean;
  onClose: () => void;
  entries: SearchEntry[];
  labels: SearchDialogLabels;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 12);
    return entries.filter((entry) => `${entry.title} ${entry.sub} ${entry.keywords}`.toLowerCase().includes(q)).slice(0, 30);
  }, [entries, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  const openEntry = (entry: SearchEntry) => {
    onClose();
    if (isExternal(entry.href)) {
      window.open(entry.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(entry.href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(results.length - 1, index + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      openEntry(results[active]);
    }
  };

  let lastType: SearchEntryType | null = null;

  return (
    <div
      className="site-search__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="site-search__panel" role="dialog" aria-modal="true" aria-label={labels.placeholder} onKeyDown={onKeyDown}>
        <input
          ref={inputRef}
          className="site-search__input"
          type="search"
          value={query}
          placeholder={labels.placeholder}
          aria-label={labels.placeholder}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="site-search__results">
          {results.length === 0 && <p className="site-search__empty">{labels.empty}</p>}
          {results.map((entry, index) => {
            const header = entry.type !== lastType ? <div className="site-search__group">{labels.groups[entry.type]}</div> : null;
            lastType = entry.type;
            const body = (
              <>
                <strong>{entry.title}</strong>
                {entry.sub && <small>{entry.sub}</small>}
              </>
            );
            return (
              <div key={`${entry.type}:${entry.href}:${entry.title}`}>
                {header}
                {isExternal(entry.href) ? (
                  <a
                    className="site-search__item"
                    href={entry.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-active={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={onClose}
                  >
                    {body}
                  </a>
                ) : (
                  <Link
                    className="site-search__item"
                    href={entry.href}
                    data-active={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={onClose}
                  >
                    {body}
                  </Link>
                )}
              </div>
            );
          })}
        </div>
        <div className="site-search__hint">{labels.hint}</div>
      </div>
    </div>
  );
}

export { TYPE_ORDER };
