"use client";

/**
 * CopyCaButton.tsx —— 详情页币名旁的复制 CA 小按钮
 */
import { useState } from "react";
import type { Locale } from "@/lib/i18n";

export default function CopyCaButton({ address, locale = "zh" }: { address: string; locale?: Locale }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = address;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      title={locale === "zh" ? "复制合约地址" : "Copy contract address"}
      aria-live="polite"
      className={`inline-flex min-h-[44px] items-center rounded-full border px-2.5 py-1 font-mono text-[11px] transition-all duration-200 ${
        copied
          ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-line text-muted hover:border-accent hover:text-accent-deep"
      }`}
    >
      {copied ? (locale === "zh" ? "✓ 已复制合约地址" : "✓ Contract copied") : (locale === "zh" ? "📋 复制合约地址" : "📋 Copy contract")}
    </button>
  );
}
