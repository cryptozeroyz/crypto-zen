/**
 * layout.tsx —— 根布局（最简 HTML 外壳）
 * 负责：主题初始化脚本、跳转链接。<html lang> 固定中文，
 * 公开站点的 Header/Footer 在 [locale]/layout.tsx 中按语言渲染，后台页面保持精简。
 */

import type { Viewport } from "next";
import { Inter, Space_Grotesk, Noto_Serif_SC, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

/* CZ2.0 字体系统（docs/brand/BRAND.md §3）：
   拉丁字体自托管子集；Noto Serif SC 按 unicode-range 按需分包且不预载，守住首屏预算 */
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
const serifCn = Noto_Serif_SC({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-serif-cn",
  display: "swap",
  preload: false,
});
const plexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-plex",
  display: "swap",
});

const themeInitScript = `(function(){try{var t=localStorage.getItem("theme");var m=window.matchMedia("(prefers-color-scheme: dark)");var apply=function(d){document.documentElement.classList.toggle("dark",d)};if(t==="light")apply(false);else if(t==="dark")apply(true);else{apply(m.matches);m.addEventListener("change",function(e){if(!localStorage.getItem("theme"))apply(e.matches)})}}catch(e){}})();`;

/* 移动端浏览器主题色：亮暗分别适配 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="zh-CN"
      className={`${inter.variable} ${grotesk.variable} ${serifCn.variable} ${plexMono.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        {/* 主题初始化：必须在首个可见元素之前执行，避免暗色用户看到白屏闪烁 */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />

        {/* 无障碍：跳转链接，仅在键盘聚焦时可见 */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-focus focus:px-4 focus:py-2 focus:text-sm focus:text-white"
        >
          跳到主要内容
        </a>

        {/* 自托管 Umami 统计（无 Cookie，仅统计 cryptozen.fun；面板 stats.cryptozen.fun） */}
        <script
          defer
          src="https://stats.cryptozen.fun/script.js"
          data-website-id="a42f1344-2402-45cf-9fa6-fdf06070b1c9"
          data-domains="cryptozen.fun"
        />

        {children}
      </body>
    </html>
  );
}
