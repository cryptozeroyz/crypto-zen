import type { Viewport } from "next";
import { IBM_Plex_Mono, Instrument_Serif, Inter, Noto_Sans_SC, Noto_Serif_SC } from "next/font/google";
import "./globals.css";
import "./editorial.css";
import "./tokens.css";
import "./ui.css";
import "./site.css";
import "./reading.css";
import "./track.css";
import "./radar.css";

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
const notoSerif = Noto_Serif_SC({
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-noto-serif-sc",
  preload: false,
});
const notoSans = Noto_Sans_SC({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-noto-sans-sc",
  preload: false,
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
    <html
      lang="zh-CN"
      data-theme="light"
      className={`${instrumentSerif.variable} ${inter.variable} ${plexMono.variable} ${notoSerif.variable} ${notoSans.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          defer
          src="https://stats.cryptozen.fun/script.js"
          data-website-id="a42f1344-2402-45cf-9fa6-fdf06070b1c9"
          data-domains="cryptozen.fun"
        />
        <script
          defer
          src="https://datafa.st/js/script.js"
          data-website-id="dfid_SY9zkpmzRc2xmrV4FGCm9"
          data-domain="cryptozen.fun"
        />
        {children}
      </body>
    </html>
  );
}
