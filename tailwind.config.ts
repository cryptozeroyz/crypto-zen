import type { Config } from "tailwindcss";

/**
 * 设计系统说明（v4 —— 蓝色系动态主题）：
 * - 亮色：浅蓝灰底 #f5f8fc、深墨蓝标题、品牌蓝 #2563eb 强调
 * - 暗色：深夜蓝底 #0a1424（深蓝不再是非黑），同族蓝色提亮
 * - 主题随系统/时间自动切换，也可手动锁定浅色或深色（globals.css 的 .dark class）
 * - 字体：无衬线正文，衬线仅作点缀
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        /** 以下颜色全部是 CSS 变量，定义在 globals.css，随亮暗主题切换 */
        paper: "var(--bg)",
        card: "var(--card)",
        ink: "var(--text)",
        heading: "var(--heading)",
        muted: "var(--muted)",
        line: "var(--line)",
        codebg: "var(--code-bg)",
        /** 品牌强调色（手绘风珊瑚橙，与首页一致） */
        accent: {
          DEFAULT: "var(--cz-brand-primary)",
          deep: "var(--cz-brand-primary-hover)",
          /** 旧李子标题色 → 品牌墨色（衬线标题改走 text-primary） */
          mint: "var(--cz-text-primary)",
        },
        brand: {
          DEFAULT: "var(--cz-brand-primary)",
          hover: "var(--cz-brand-primary-hover)",
          soft: "var(--cz-brand-primary-soft)",
          border: "var(--cz-brand-primary-border)",
        },
        up: { DEFAULT: "var(--cz-market-up)", text: "var(--cz-market-up-text)", bg: "var(--cz-market-up-bg)" },
        down: { DEFAULT: "var(--cz-market-down)", bg: "var(--cz-market-down-bg)" },
        warn: { DEFAULT: "var(--cz-risk-warning)", text: "var(--cz-risk-warning-text)", bg: "var(--cz-risk-warning-bg)" },
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "ui-sans-serif",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          "sans-serif",
        ],
        display: ["var(--font-grotesk)", "var(--font-inter)", "-apple-system", "sans-serif"],
        mono2: ["var(--font-plex)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        serif: [
          "var(--font-serif-cn)",
          '"Iowan Old Style"',
          '"Palatino Linotype"',
          "Palatino",
          "Georgia",
          '"Songti SC"',
          '"Noto Serif SC"',
          "SimSun",
          "serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          '"SF Mono"',
          "Menlo",
          "Consolas",
          '"Liberation Mono"',
          "monospace",
        ],
      },
      maxWidth: {
        /** 文章阅读宽度 */
        content: "680px",
        /** 全站版心宽度（Hero / 卡片列表） */
        site: "1080px",
      },
      keyframes: {
        "spin-slow": {
          from: { transform: "rotate(0deg)" },
          to: { transform: "rotate(360deg)" },
        },
      },
      animation: {
        "spin-slow": "spin-slow 90s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
