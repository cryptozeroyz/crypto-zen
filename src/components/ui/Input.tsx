import type { InputHTMLAttributes } from "react";

/** 输入框：最小高度 44px，字号 16px（避免移动端自动放大） */
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={["ui-input", className ?? ""].filter(Boolean).join(" ")} {...rest} />;
}
