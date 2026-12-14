/**
 * SkipLink.tsx —— 无障碍跳转链接（仅键盘聚焦时可见）
 * 文案由调用方传入：公开站按语言取词典（nav.skipToContent），后台固定中文。
 */

export default function SkipLink({ label }: { label: string }) {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-focus focus:px-4 focus:py-2 focus:text-sm focus:text-white"
    >
      {label}
    </a>
  );
}
