import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/** 按钮变体：primary（强调）/ secondary（描边，默认）/ ghost（无边框） */
export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "md" | "sm";

function buttonClass(variant: ButtonVariant, size: ButtonSize, className?: string): string {
  return [
    "ui-btn",
    variant === "secondary" ? "" : `ui-btn--${variant}`,
    size === "sm" ? "ui-btn--sm" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

type ButtonLinkProps = {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 外链：新窗口打开并加 rel */
  external?: boolean;
  className?: string;
  children: ReactNode;
};

/** 链接形态的按钮（站内用 next/link，外链用 <a>） */
export function ButtonLink({ href, variant = "secondary", size = "md", external = false, className, children }: ButtonLinkProps) {
  const cls = buttonClass(variant, size, className);
  if (external) {
    return (
      <a className={cls} href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link className={cls} href={href}>
      {children}
    </Link>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

/** 原生按钮 */
export function Button({ variant = "secondary", size = "md", className, children, ...rest }: ButtonProps) {
  return (
    <button className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}
