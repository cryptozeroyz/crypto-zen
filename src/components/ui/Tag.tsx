import type { ReactNode } from "react";

/** 标签：默认描边；live 表示"在线/进行中" */
export function Tag({ children, tone = "default", className }: { children: ReactNode; tone?: "default" | "live"; className?: string }) {
  return <span className={["ui-tag", tone === "live" ? "ui-tag--live" : "", className ?? ""].filter(Boolean).join(" ")}>{children}</span>;
}
