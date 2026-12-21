import type { Viewport } from "next";
import { IBM_Plex_Mono, Instrument_Serif, Inter } from "next/font/google";
// Bundle the CJK font subsets from the lockfile instead of fetching them at build time.
import "@fontsource-variable/noto-sans-sc";
import "@fontsource-variable/noto-serif-sc";
import "./globals.css";
import "./editorial.css";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-instrument-serif",
});
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-inter",
});
const plexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-plex-mono",
});
const themeInitScript = `(function(){try{var t=localStorage.getItem("theme");var m=window.matchMedia("(prefers-color-scheme: dark)");var apply=function(d){document.documentElement.classList.toggle("dark",d);document.documentElement.dataset.theme=d?"dark":"light"};if(t==="light")apply(false);else if(t==="dark")apply(true);else{apply(m.matches);m.addEventListener("change",function(e){if(!localStorage.getItem("theme"))apply(e.matches)})}}catch(e){}})()`;

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F4EF" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0F11" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-theme="light">
      <body className={`flex min-h-screen flex-col ${instrumentSerif.variable} ${inter.variable} ${plexMono.variable}`}>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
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
