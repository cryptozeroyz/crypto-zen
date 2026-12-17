/**
 * LifecycleBadge.tsx —— 叙事生命周期阶段徽章（纯展示，服务端可用）
 * 五个阶段的配色与主站气质一致：低饱和、纸感。
 */

import type { Lifecycle } from "@/lib/radar/heat";

const STYLES: Record<Lifecycle, string> = {
  collecting: "text-muted border-dashed",
  emerging: "text-emerald-700 dark:text-emerald-400",
  heating: "text-orange-700 dark:text-orange-400",
  peaking: "text-red-700 dark:text-red-400",
  cooling: "text-sky-700 dark:text-sky-400",
  dormant: "text-muted",
};

export default function LifecycleBadge({
  lifecycle,
  label,
  title,
  size = "sm",
}: {
  lifecycle: Lifecycle;
  label: string;
  /** tooltip：阶段含义说明 */
  title?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      title={title}
      className={`ed-tag ${STYLES[lifecycle]} ${
        size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]"
      }`}
    >
      {label}
    </span>
  );
}
