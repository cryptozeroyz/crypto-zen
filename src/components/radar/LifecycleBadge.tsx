/**
 * LifecycleBadge.tsx —— 叙事生命周期阶段徽章（纯展示，服务端可用）
 * 配色走 tokens.css 的语义色：新兴=涨色、升温=警示色、见顶=跌色、降温=强调色、采集中/沉寂=虚线描边。
 */

import type { Lifecycle } from "@/lib/radar/heat";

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
      className={`rd-lifecycle rd-lifecycle--${lifecycle}${size === "md" ? " rd-lifecycle--md" : ""}`}
    >
      {label}
    </span>
  );
}
