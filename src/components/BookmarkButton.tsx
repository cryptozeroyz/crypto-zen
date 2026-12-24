"use client";

/**
 * BookmarkButton.tsx —— 收藏/取消收藏（localStorage）
 * 挂载后才渲染真实状态避免水合不一致；挂载前渲染等尺寸占位，避免布局跳动。
 */

import { useEffect, useState } from "react";
import { isBookmarked, toggleBookmark } from "@/lib/reading";

interface BookmarkButtonProps {
  slug: string;
  labels: { bookmark: string; bookmarked: string; unbookmark: string };
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={14}
      height={14}
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="m12 2.8 2.83 5.86 6.42.9-4.66 4.5 1.13 6.38L12 17.3l-5.72 3.14 1.13-6.38-4.66-4.5 6.42-.9L12 2.8Z" />
    </svg>
  );
}

export default function BookmarkButton({ slug, labels }: BookmarkButtonProps) {
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(isBookmarked(slug));
    setMounted(true);
  }, [slug]);

  const className = ["ui-btn", "ui-btn--sm", active ? "ui-btn--on" : ""].filter(Boolean).join(" ");

  if (!mounted) {
    return (
      <span className={className} aria-hidden="true" style={{ visibility: "hidden" }}>
        {labels.bookmark}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setActive(toggleBookmark(slug))}
      aria-pressed={active}
      aria-label={active ? labels.unbookmark : labels.bookmark}
      title={active ? labels.unbookmark : labels.bookmark}
      className={className}
    >
      <StarIcon filled={active} />
      {active ? labels.bookmarked : labels.bookmark}
    </button>
  );
}
