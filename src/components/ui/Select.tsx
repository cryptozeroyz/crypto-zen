import type { SelectHTMLAttributes } from "react";

/** 下拉框：与 Input 同一套尺寸与描边 */
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={["ui-select", className ?? ""].filter(Boolean).join(" ")} {...rest}>
      {children}
    </select>
  );
}
