"use client";

/**
 * CopyCaButton.tsx —— 合约地址旁的复制按钮（投研档案 / 雷达代币表共用）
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
      className={copied ? "tr-action tr-badge--up" : "tr-action"}
    >
      {copied ? (locale === "zh" ? "✓ 已复制合约地址" : "✓ Contract copied") : (locale === "zh" ? "复制合约地址" : "Copy contract")}
    </button>
  );
}
