# CLAUDE.md — Crypto Zen 个人网站

个人主页 + 写作空间 + Track Record 投研看板。Next.js 14 (App Router) + TypeScript + Tailwind，文章存本地 Markdown，部署 GitHub → VPS（GitHub Actions 自动部署，push main 即上线）。Vercel 已弃用：不再为函数数量等平台约束做设计。

## 常用命令

```bash
npm run dev          # 本地开发
npm run build        # 生产构建
npm run typecheck    # tsc --noEmit
npm run lint         # next lint（0 错误门槛）
npm run test         # vitest run（28 用例）
npx tsx scripts/migrate-calls.ts           # 迁移 dry-run
npx tsx scripts/migrate-calls.ts --execute # 迁移执行（按 call.id 幂等 upsert + 单调合并）
```

推送即部署：push 到 main → GitHub Actions 构建 standalone → rsync(--delete，排除 .env 与 content/flowers.json) → pm2 restart。

## Track Record 数据结构（content/calls.json）

**唯一数据源**：`src/lib/calls.ts` 的 Zod schema（类型全部推导）。记录 = `{ call, updates[], outcome|null }`。

- **Call（发布后锁定）**：id(`YYYY-MM-DD-slug`)、chain/tokenName/symbol/contractAddress、calledAt（ISO 精确到分钟）、stance、priceAtCall/mcapAtCall（priceSource: auto|manual）、narrative/thesis/catalysts/risks、narrativeType、horizon、**invalidation 必填**、target/stopMcap、**disclosure 必填**（position/sponsored/referral；`unknown` 仅限 isHistorical）、relatedReports、isHistorical。
- **Update（只追加）**：note / thesis-change / position-change / closed。
- **Outcome（一次）**：verdict、returnAtClose（数据层自动算，不可手填）、max/minMcap、maxDrawdown、invalidationTriggered、lessons、mistakeType。

**不可变性规则**（`src/lib/calls-store.ts`，有测试覆盖）：
- 修改 `LOCKED_CALL_FIELDS`（17 个字段）→ 抛 `ImmutableCallError`；
- 写入 Outcome 后记录冻结（拒绝新 Update/重复复盘）；
- 演进只能 appendUpdate。一切写入走 `applyCreateCall / applyAppendUpdate / applyCloseCall` 纯函数。

**派生指标**（`src/lib/calls-stats.ts`）：status=open/closed/expired（超 horizon 待复盘）；胜率=correct÷已结束（unresolved 不计）；涨跌幅/回撤一律**中位数**；`<5` 已复盘显示小样本提示。

## 录入流程（后台）

`/admin` → 投研工作台（关注/日志/判断三页合一，以币为中心）：
1. **定位/新建**：顶部粘 CA 回车——已有则定位，没有则带行情打开「新建判断」（⚡ 自动抓取记 pool 与 priceSource）。
2. **判断子面板**：快照只读 + 证伪条件常显；「追加更新」（note/thesis-change/position-change/closed）；「复盘关闭」（⚡ 现价 + ⚡ 从 K 线计算 max/min 市值）；复盘后冻结。
3. **快记子面板**：即写即存，自动关联当前币（tokens 写 symbol+CA），会出现在前台该币时间线。
4. **持仓子面板**：改披露（position/entryPrice/sizeTier/sponsored/referral）→ `/api/admin/calls/disclosure`（锁定字段原样校验）；持仓变动留 position-change 更新。
5. **未关联日志**：列表底部入口，游离日志可「挂到某币」（journal upsert by id）或删除。

## 关键约定

- 文案 i18n 全在 `src/lib/i18n.ts`（zh + `en: typeof zh`，缺 key 编译报错）；Track Record 在 `dictionary.trackRecord`；**词典必须可序列化**（禁止函数字段，server→client 传参会崩——曾经踩过）。
- 枚举值英文存储，显示层翻译（`src/components/dashboard/tr.ts`）。
- 公开 API 限流：`/api/market` 令牌桶 60/min/IP（`src/lib/rate-limit.ts`）。
- 文章/封面/OG 图中文字体：构建期下载到 `standalone/fonts/`（VPS 访问 Google Fonts 不稳），运行时本地优先、Google 回退（`src/lib/og-fonts.ts`）。
- 历史迁移数据（isHistorical=true）必须显示「历史记录，非事前判断」，不得伪装成事前判断。
- **存储红线**（`src/lib/storage.ts`，2026-12 安全整改）：生产环境缺 `GITHUB_TOKEN`/`GITHUB_REPO` 时**拒绝写入**（fail-closed）——服务器本地写入会被下次部署的 `rsync --delete` 覆盖丢失；公开页读 `calls.json` 用 `readCallRecordsCached()`（60s 数据缓存 + GitHub 失败回退本地副本，页面可静态化），后台读用 `readCallRecords()`（实时）；`next/image` 优化已显式关闭（standalone 未装 sharp）。

## 新设计系统（2026-12 改版，P0 / P1 / P2 已落地）

- **token 唯一来源**：`src/app/tokens.css`（`--ui-*`）。新组件与新页面只用这组变量；旧 `ed-*`（editorial.css）与 `cz-*`（globals.css）页面在 P2 / P3 迁移前保持原样，迁移完再删旧层。
- **组件**：`src/components/ui/*`（Button / Tag / Card / Input / Select / Table / Prose），样式在 `src/app/ui.css`；页面只组装，不写零散样式。
- **外壳**：`src/components/shell/*`（SiteHeader / SiteFooter / SearchDialog / ReadingProgress），样式在 `src/app/site.css`；`[locale]/layout.tsx` 服务端构建搜索索引（`src/lib/search.ts`，读本地文件，不新增 API）传给 Header。
- **硬规则**：全站禁止小于 12px 的字号；可点击元素不小于 44px。`npm run check:style` 只对严格区（新设计系统文件）报错，旧区只统计数量。
- **作品数据**：`content/works.json` + `src/lib/works.ts`（Zod）。中英字段成对（`summary`/`summaryEn`、`tags`/`tagsEn`、`coverAlt`/`coverAltEn`），英文缺失回退中文；封面放 `public/works/`（16:10，`next/image` 优化已关，用原生 `<img>`）。
- **首页**：`/[locale]` 为 ISR（`revalidate = 60`，不再 force-dynamic），顺序固定为 定位 → 作品 → 文章 → 投研摘要。
- **阅读体验（P2）**：`src/app/reading.css` + `src/components/reading/{PostArchive,ArticleToc}.tsx`。列表页：分类胶囊 + 16px 搜索框 + 按年分组 + 摘要两行截断；文章页：正文 18px / 1.8 / 68ch，提要、风险提示、上下篇、作品链接共用同一条 68ch 标尺，目录桌面 sticky 并高亮当前节、窄屏折叠，封面与正文同宽且不裁切。旧 `components/Toc.tsx` 与 `components/editorial/EditorialArchive.tsx` 已删除。
- **字体变量陷阱**：next/font 的 `--font-*` 变量类必须挂在 `<html>`（`src/app/layout.tsx`），不能只挂 `<body>`——`tokens.css` 的 `--ui-font-*` 在 `:root` 声明，`var()` 在声明元素上求值，变量不在 `:root` 时整条声明失效，衬线与等宽会静默回退成无衬线。
