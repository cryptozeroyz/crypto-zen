/**
 * siteConfig.ts —— 全站基础配置
 *
 * 文案（含中英文）统一在 src/lib/i18n.ts 的多语言字典里维护，
 * 这里只放不随语言变化的信息：站点名、域名、社交链接、页脚版权名。
 */

export const siteConfig = {
  /** 站点标题（品牌名） */
  title: "CryptoZen",

  /** 部署后的站点地址（用于 canonical / OG / sitemap） */
  url: "https://cryptozen.fun",

  /** 社交与联系方式（X / Telegram + 自有品牌） */
  social: {
    twitter: "https://x.com/0CryptoZero",
    twitterHandle: "@0CryptoZero",
    telegram: "https://t.me/YZWEB3",
    /** GEO 服务品牌 */
    peekgeolab: "https://peekgeolab.com/",
  },

  /**
   * Last.fm「最近在听」（可选）：
   * 在 https://www.last.fm/api/account/create 申请免费 API key 后填入 user + apiKey。
   * 留空则首页显示 public/status.json 里的「现在在做什么」。
   */
  lastfm: {
    user: "",
    apiKey: "",
  },

  /** 页脚（签名文案随语言变化，在 src/lib/i18n.ts 的 footer.signature 维护） */
  footer: {
    copyrightName: "CryptoZen",
  },
} as const;

export type SiteConfig = typeof siteConfig;
