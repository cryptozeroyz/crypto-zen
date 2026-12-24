import type { ReactNode } from "react";

/** 表格：外层负责横向滚动，表头 12px、正文 14px */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="ui-table-scroll">
      <table className={["ui-table", className ?? ""].filter(Boolean).join(" ")}>{children}</table>
    </div>
  );
}
