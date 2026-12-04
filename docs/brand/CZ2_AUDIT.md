# CryptoZen 2.0 — Phase 01 全站现状审计

> 审计日期：2026-12-04 · 基线：main@840723f · 测试基线：138 项 · 本文档只描述现状与问题，方案见 CZ2_PLAN.md

## 1. 技术架构（现状健康，红线内不动）

- Next.js 14 App Router + TS + Tailwind（无 UI 库）· 自托管 VPS（Caddy + pm2）· SQLite（radar.db）+ content/*.json
- 三条数据管线：市场 15min / 社交 30min / 内容日更；后台 GitHub 同步保存
- 18 个公开路由（中英 ×2）、60+ 组件、138 测试、SEO 全套（sitemap 动态/hreflang/OG/JSON-LD/llms.txt）

## 2. 视觉资产盘点

| 资产 | 现状 | 评价 |
|---|---|---|
| 色板 | 纸底 #f6f3ee / 墨 #2a2230 / 珊瑚 #ff5b3a / 李子 #5c2a52 / 灰紫 muted；深色平行一套 | **已是辨识度资产**，符合 Zen+Editorial 气质，HIG 对比度已修正 |
| 字体 | 正文系统 sans；标题 `font-serif` = **系统衬线栈**（Mac 得 Iowan/宋体，Windows 得 Georgia/中易宋体） | ⚠ **最大短板**：跨平台字形完全不一致，"编辑感"在 Windows 上塌掉 |
| 数据字 | font-mono + tabular-nums 已普及 | 好，保留 |
| 手绘签名 | 不对称圆角 `rounded-[6px_10px_6px_12px]`、虚线边框 ×28 处、角标框 | **独有基因**，但目前只在 dashboard/分享按钮出现，全站不统一 |
| 组件 | 三种卡片方言并存：手绘虚线卡（TrackRecord）/ 圆角实线卡（Radar）/ 素卡（admin）；Badge/Stat/表格各自为政 | ⚠ 需要统一 primitives |
| 动效 | 200ms 过渡 + 入视淡入 + reduced-motion 支持 | 已克制，规格化即可 |

## 3. 信息架构现状

- 顶部导航 8 项平铺：首页/投研日志/叙事雷达/文章/方程式新闻/推荐/好运签/关于 —— **无分组语义**，情报与研究混排
- 首页区块顺序：Hero → Track Record → （雷达未上首页）→ 文章 → 推荐… —— 品牌主张「独立研究+情报」在首屏只有 Track Record 一条腿
- 页面容器宽度不一致：720/760/max-w 混用；雷达全宽表格 vs 文章窄栏

## 4. 问题清单（按影响排序）

1. **P1 字体跨平台不一致**：标题衬线随操作系统漂移，品牌字形不可控
2. **P1 卡片三方言**：同一站点三种容器语言，违背"统一视觉规范"目标
3. **P2 导航无信息分组**：8 项平铺，新访客无法理解站点结构（研究/情报/记录三条主线不可见）
4. **P2 首页品牌表达弱**：Hero 之后直接进 Track Record，缺「这个站是什么、方法论是什么」的编辑式陈述区
5. **P2 数据表格规范缺失**：数字对齐/密度/斑马纹/悬停无统一规则（雷达表格 vs 后台表格 vs dashboard 行式卡各一套）
6. **P3 页面节奏**：区块间距/标题层级（eyebrow+H2）有雏形但未 token 化，新页面靠复制粘贴
7. **P3 品牌资产**：OG 图三套模板各自演化、无统一 wordmark 规范、favicon 仅头像

## 5. 功能基线（升级不得回归）

18 路由全部 200 · 138 测试 · 三管线 cron（ingest/social/brief+backup）· 后台 5 个 Radar 标签 + 文章/投研/链接管理 · TG 推送 · 双语 SEO 全套 · HIG 无障碍基线（对比度/焦点环/reduced-motion/触达 28px）· 深色模式。
