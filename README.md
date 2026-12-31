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
- **Projects（独立开发作品）** —— 产品范围、功能、状态、访问地址和开发历程，支持后台排序与上下架
- **Work With Me（商业合作）** —— Web3 运营、项目研究、GEO、官网与文档中心、公开数据看板及运营 SOP；不包含投资建议、交易信号或资金托管
- **Operations Resources（运营资源）** —— 运营模板、PRD、研究框架、上线检查清单与 SEO/GEO 工具资源，支持免费获取与商务咨询
- **Inquiry CRM（合作线索）** —— 本地私有线索表，支持最小化收集、服务端鉴权、幂等同步及失败重试
- **Writing（研究文章）** —— 中英双语的长篇研究笔记（Markdown 管理、AI 辅助翻译）
- **News（方程式新闻）** —— 毫秒级加密快讯聚合
- **Daily Zen（每日一签）** —— 市场之外的小角落

## 技术栈

| 层 | 选型 |
|---|---|
| 框架 | Next.js 14（App Router）· TypeScript · Tailwind CSS（无 UI 库，手写组件） |
| 数据 | SQLite（better-sqlite3，WAL）+ `content/*.json`；市场数据 DexScreener / GeckoTerminal（署名）|
| AI | 分类 / 摘要 / 简报 / 复盘草稿） |
| 推送 | Telegram Bot（频道简报 + 管理员告警） |
| 部署 | 自托管 VPS（Ubuntu · Caddy 反代 · pm2），push main 经 GitHub Actions 构建 + rsync 自动部署 |
| SEO | 双语 sitemap（动态）· hreflang · OG 图自动生成 · JSON-LD · llms.txt |

## 目录速览

```
src/app/[locale]/    公开页面（/ /dashboard /radar /writing /news /about ...）
src/app/admin/       后台（文章 / 投研 / Radar / 商业项目 / 运营资源 / 合作线索）
src/app/api/         API（market / radar cron / admin catch-all）
src/lib/radar/       MemeRadar 引擎（采集 / 分类 / 热度 / 评分 / 社交）
src/components/      组件（radar / dashboard / admin 子目录）
content/             文章与业务数据（JSON / Markdown）
docs/                设计文档（品牌 / MemeRadar / CZ2.0 升级计划）
```

## 设计规范

视觉与交互规范见 [CryptoZen 3.0 设计规范](docs/brand/CZ3_DESIGN.md)：研究刊物版式、暖纸与深色主题、双语研究记录，以及对比度与无障碍基线（WCAG AA）。全站统一采用 Swiss Editorial × Japanese Ma × Print Broadsheet 风格，高保真原型见 [主页](docs/brand/CZ3_EDITORIAL_PROTOTYPE.html) 与 [内页](docs/brand/CZ3_INNER_PROTOTYPES.html)。实施顺序与验收见 [改版执行计划](docs/brand/CZ3_ROADMAP.md)。

## 声明

个人研究与产品实践项目。站内所有内容仅为研究笔记与数据聚合，**不构成任何投资建议**；Memecoin 风险极高，请自行 DYOR。
