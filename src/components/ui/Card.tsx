import type { ReactNode } from "react";

/** 卡片：表面 + 1px 描边 + 12px 圆角，不用投影 */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={["ui-card", className ?? ""].filter(Boolean).join(" ")}>{children}</div>;
}
