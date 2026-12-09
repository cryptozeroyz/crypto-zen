# CryptoZen

> **Independent Crypto Research & Intelligence**
> One Person. Independent Research. Open Record.
>
> 一个人的加密研究与市场情报工作台。每一次判断、更新与复盘，公开留痕。

**线上地址**：[cryptozen.fun](https://cryptozen.fun/)

---

## 这个项目是什么

CryptoZen 是一个独立研究品牌的个人网站 + 产品集合，不是交易所、喊单平台或传统博客：

- **Track Record（投研日志）** —— 对代币的每一次判断、更新、复盘全部公开留痕，研究以来表现与个人持仓收益分开披露
- **MemeRadar（叙事雷达）** —— AI 辅助的市场叙事情报工具：23+ 叙事实时热度分（0-100）、生命周期判定、关联代币、市场×社交双引擎、每日叙事简报推送 Telegram
- **Writing（研究文章）** —— 中英双语的长篇研究笔记（Markdown 管理、AI 辅助翻译）
- **News（方程式新闻）** —— 毫秒级加密快讯聚合
- **Daily Zen（每日一签）** —— 市场之外的小角落

## 技术栈

| 层 | 选型 |
|---|---|
| 框架 | Next.js 14（App Router）· TypeScript · Tailwind CSS（无 UI 库，手写组件） |
| 数据 | SQLite（better-sqlite3，WAL）+ `content/*.json`；市场数据 DexScreener / GeckoTerminal（署名）|
| AI | DeepTime 网关统一入口（分类 / 摘要 / 简报 / 复盘草稿） |
| 推送 | Telegram Bot（频道简报 + 管理员告警） |
| 部署 | 自托管 VPS（Ubuntu · Caddy 反代 · pm2），push main 经 GitHub Actions 构建 + rsync 自动部署 |
| SEO | 双语 sitemap（动态）· hreflang · OG 图自动生成 · JSON-LD · llms.txt |

## 本地开发

```bash
git clone https://github.com/cryptozeroyz/crypto-zen.git
cd crypto-zen
npm ci
npm run dev        # http://localhost:3000
```

需要环境变量时复制 `.env.example` 为 `.env` 并按注释填写（AI Key、TG Bot 等均为可选，缺省自动降级）。

```bash
npm test           # vitest（138 项）
npm run build      # 产物 standalone，可 pm2 直接跑
```

## 目录速览

```
src/app/[locale]/    公开页面（/ /dashboard /radar /writing /news /about ...）
src/app/admin/       后台（文章 / 投研 / Radar 五个管理标签）
src/app/api/         API（market / radar cron / admin catch-all）
src/lib/radar/       MemeRadar 引擎（采集 / 分类 / 热度 / 评分 / 社交）
src/components/      组件（radar / dashboard / admin 子目录）
content/             文章与业务数据（JSON / Markdown）
docs/                设计文档（品牌 / MemeRadar / CZ2.0 升级计划）
```

## 设计规范

视觉与交互规范见 [docs/brand/BRAND.md](docs/brand/BRAND.md)：克莱因蓝品牌体系、字体系统（Space Grotesk / Inter / Noto Serif SC / IBM Plex Mono）、对比度与无障碍基线（WCAG AA）。

## 声明

个人研究与产品实践项目。站内所有内容仅为研究笔记与数据聚合，**不构成任何投资建议**；Memecoin 风险极高，请自行 DYOR。
