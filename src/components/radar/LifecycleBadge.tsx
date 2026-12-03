/**
 * LifecycleBadge.tsx —— 叙事生命周期阶段徽章（纯展示，服务端可用）
 * 五个阶段的配色与主站气质一致：低饱和、纸感。
 */

import type { Lifecycle } from "@/lib/radar/heat";

const STYLES: Record<Lifecycle, string> = {
  collecting: "border-dashed border-line bg-transparent text-muted",
  emerging: "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
  heating: "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-400",
  peaking: "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-400",
  cooling: "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-400",
  dormant: "border-line bg-black/[0.03] text-muted dark:bg-white/[0.04]",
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
      className={`inline-flex items-center rounded-full border font-medium ${STYLES[lifecycle]} ${
        size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[10.5px]"
      }`}
    >
      {label}
    </span>
  );
}
