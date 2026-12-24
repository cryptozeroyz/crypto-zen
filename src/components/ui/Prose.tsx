import type { ReactNode } from "react";

/** 长文阅读容器：18px / 1.8 行高 / 68ch 宽，段落间距 = 1 行高 */
export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={["ui-prose", className ?? ""].filter(Boolean).join(" ")}>{children}</div>;
}
