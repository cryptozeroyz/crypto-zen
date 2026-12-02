# MemeRadar — 技术架构文档

> 版本 v0.1 · 2026-12-02 · 状态：待创始人确认
> 约束：一人可维护 · 2核2GB Ubuntu VPS · 月增成本 ≤ $10 · 不重构主站现有代码

## 1. 总体架构决策

**MemeRadar 作为现有 cryptozen Next.js 应用的子模块实现**（路由前缀 `/[locale]/radar`），而不是独立项目。理由：

- 复用已验证的基础设施：VPS、Caddy 反代、pm2、GitHub Actions CI/CD、后台认证、i18n、SEO/OG 图管线、DeepSeek 接入、限流缓存模式 —— 一人维护成本最低。
- 共享域名权重，SEO 从零积累的问题不存在。
- 2GB 内存 VPS 跑两个 Next.js 实例是浪费；一个实例加一个 SQLite 文件足够。

**新增的唯一重型依赖是 `better-sqlite3`**（同步 API、预编译二进制、零配置，2GB 内存友好）。时序快照数据不适合主站现有的 JSON 文件方案，SQLite 是 founder 指定技术栈且完全够用到数万日活。

```
┌────────────────────────────── VPS (Ubuntu 2C2G) ──────────────────────────────┐
│                                                                               │
│  crontab ──► curl localhost:3000/api/radar/cron/*  (Bearer CRON_SECRET)       │
│                     │                                                         │
│                     ▼                                                         │
│  ┌────────────────────────────────────────────────────────┐                  │
│  │  Next.js (pm2, 现有实例)                                │                  │
│  │  ├─ 页面  /[locale]/radar/*        (SSG/ISR, 5~30min)  │                  │
│  │  ├─ API   /api/radar/*             (公开, 限流+缓存)    │                  │
│  │  ├─ Cron  /api/radar/cron/*        (鉴权, 数据采集/AI)  │                  │
│  │  ├─ Admin /[locale]/admin → Radar tab (现有认证)        │                  │
│  │  └─ lib/radar/*  采集·热度·生命周期·AI·推送             │                  │
│  │                     │                                   │                  │
│  │              better-sqlite3 (WAL)                       │                  │
│  └─────────────────────┼───────────────────────────────────┘                  │
│                        ▼                                                      │
│              data/radar.db  ──► 每日 .backup → gzip → 本地+对象存储            │
│                                                                               │
└──────────┬──────────────────┬──────────────────┬──────────────────────────────┘
           ▼                  ▼                  ▼
     DexScreener API    GeckoTerminal API    DeepTime API     Telegram Bot API
     (免费,300rpm)      (免费,30rpm,署名)     (按 token 计费)   (免费,30msg/s)
```

## 2. 数据流（三条管线）

### 2.1 采集管线（每 15 分钟，cron → `/api/radar/cron/ingest`）

1. 从 DexScreener 拉取：`token-profiles`（新代币资料）、`boosts`（付费推广=注意力代理指标）、叙事关联代币的批量行情（`tokens/{cas}`，≤30 CA/请求）。
2. 从 GeckoTerminal 拉取：trending pools（补充发现渠道）。
3. 外部数据全部经 Zod schema 校验清洗（字段裁剪、数值范围检查、URL 白名单），不合格丢弃并记日志。
4. 写入 `token_snapshots`；新代币进入 `tokens` 待分类队列。
5. 每次运行写 `ingest_log`（来源、条数、耗时、错误）。失败时发 Telegram 告警给管理员。

### 2.2 叙事计算管线（每 30 分钟，随 ingest 后触发）

1. **代币→叙事分类**：新代币由 DeepSeek 分类（输入：name/symbol/简介/链，输出：叙事 slug + 置信度），置信度 < 0.6 或新叙事建议进入后台人工审核队列；管理员可手工改判。结果存 `narrative_tokens`（含 `source: ai|manual`）。
2. **热度分计算**（确定性公式，对全部活跃叙事）：

   ```
   heat = 100 × ( 0.40 × norm(log10(volume24h_sum + 1))
                + 0.25 × norm(mcap加权平均change24h, 截断±100%)
                + 0.15 × norm(log10(liquidity_sum + 1))
                + 0.10 × norm(token_count)
                + 0.10 × norm(boost_count) )
   ```

   - `norm()` 为全叙事横截面 min-max 归一；所有输入取该叙事下 `is_simulated=0` 代币的最新快照。
   - 权重写在配置文件里，改动需记录 changelog；公式全文公开在方法说明页（透明度 = 可信度）。
3. 写入 `narrative_heat_snapshots`（含各因子分量 JSON，便于事后解释「为什么涨」）。
4. **生命周期迁移**：基于最近 7 天热度序列的确定性规则（详见 PRD 定义），迁移事件写入 `lifecycle_events`（用于推送与图表标注）。

### 2.3 内容管线（每日 08:00 UTC+8 + 管理员手动触发）

1. 汇总过去 24h 数据（Top 叙事变动、生命周期迁移、异动代币）为结构化 facts JSON。
2. DeepSeek（`deepseek-flash`，便宜档）按模板生成英文简报 → 再生成中文版本；叙事摘要同理（仅在热度变化 > 阈值或每 3 天强制刷新，控制成本）。
3. 存 `ai_contents`：全文 + 使用的 facts JSON + 模型名 + 数据截止时间（页面展示三要素：来源、更新时间、AI 标识）。
4. 08:30 推送 Telegram 频道（双语各一条）；关注者异动提醒即时发送（每用户每日上限 5 条，防打扰）。

## 3. 目录结构（新增部分，均在现有仓库内）

```
src/
├─ app/
│  ├─ [locale]/radar/                 # 公开页面
│  │  ├─ page.tsx                     # 热度排行榜（首页即榜单）
│  │  ├─ narrative/[slug]/page.tsx    # 叙事详情
│  │  ├─ briefs/page.tsx              # 简报存档列表
│  │  ├─ briefs/[date]/page.tsx       # 简报详情
│  │  └─ watchlist/page.tsx           # 我的关注（需登录）
│  └─ api/radar/
│     ├─ leaderboard/route.ts         # GET 榜单（s-maxage=300）
│     ├─ narratives/[slug]/route.ts   # GET 详情+热度序列
│     ├─ watch/route.ts               # POST 关注/取关（需会话）
│     ├─ auth/telegram/route.ts       # Telegram Login 校验
│     └─ cron/
│        ├─ ingest/route.ts           # 采集+计算（Bearer 鉴权）
│        ├─ brief/route.ts            # 每日简报+推送
│        └─ alerts/route.ts           # 关注者异动提醒
├─ lib/radar/
│  ├─ db.ts                           # better-sqlite3 连接（WAL, 单写者）
│  ├─ migrations.ts                   # 启动时执行幂等迁移
│  ├─ ingest.ts                       # 数据源客户端 + Zod 清洗
│  ├─ heat.ts                         # 热度分 + 生命周期（纯函数，可单测）
│  ├─ classify.ts                     # DeepSeek 分类
│  ├─ content.ts                      # 摘要/简报生成
│  ├─ telegram.ts                     # Bot 推送（复用现有 TG 配置）
│  └─ ratelimit.ts                    # 内存令牌桶（公开 API 用）
└─ components/radar/                  # 榜单卡片、热度图、生命周期徽标等
data/radar.db                         # SQLite（.gitignore，备份脚本覆盖）
docs/memeradar/                       # 本文档目录
```

## 4. 页面渲染策略（SEO 与性能）

| 页面 | 策略 | 缓存 |
|---|---|---|
| 排行榜 | ISR | 5 分钟 |
| 叙事详情 | ISR + `generateStaticParams`（Top 100 叙事预渲染） | 10 分钟 |
| 简报页 | SSG（发布后不变） | 永久 |
| API | 路由缓存 + `s-maxage` + stale-while-revalidate | 5 分钟 |

2GB 内存保护：ISR 页面总量控制在 ~200 个以内；图表数据 API 单次最多返回 500 个点（降采样）；SQLite 查询全部走索引（见 DATABASE.md）。

## 5. 关键技术选择记录（ADR 摘要）

| 决策 | 选择 | 理由 / 放弃的备选 |
|---|---|---|
| 应用形态 | 主站子模块 | 独立项目 → 双倍运维；子域名 → SEO 从零开始 |
| 数据库 | SQLite + better-sqlite3 | Postgres → 2GB 内存多一个常驻进程，一人维护成本高；JSON 文件 → 无法承载时序快照 |
| 定时任务 | 系统 crontab → HTTP 触发 Next 路由 | 独立 worker 进程 → 内存与运维成本；Vercel Cron → 与自托管 VPS 不符 |
| AI 模型 | DeepTime 网关（默认 deepseek-v4.1-flash-1017） | 全站统一入口（src/lib/ai.ts），可经 DEEPTIME_MODEL 切换 |
| 图表 | lightweight-charts（主站已在用） | 引入新图表库 → 包体积与维护面扩大 |
| 用户认证 | Telegram Login Widget | 邮箱魔法链接 → 需要 SMTP 服务；NextAuth → 引入重依赖 |
| 热度算法 | 确定性加权公式 | 纯 AI 打分 → 不可解释、无法复现、E-E-A-T 受损 |
| 推送 | Telegram Bot（频道+私聊） | 邮件 → 送达率与成本；Discord → 目标用户重合度低于 TG |

## 6. 失败与降级设计

- **DexScreener 不可用**：榜单用最近一次成功快照渲染（标注数据时间），连续 3 次失败 TG 告警管理员；GeckoTerminal 作为行情兜底源。
- **DeepTime 不可用/超时**：客户端有界重试（429/5xx/网络错误最多 2 次）；分类队列积压待下次处理；摘要展示上一版本（保留历史）；简报当天缺失时频道发「今日简报延迟」而非沉默。
- **Telegram 发送失败**：指数退避重试 3 次后放弃并记 `push_log`，不阻塞内容生成。
- **SQLite 锁冲突**：WAL 模式 + `busy_timeout=5000` + 全站单写者（只有 cron 路由写库，页面只读）。
- **磁盘将满**：快照表按保留策略自动清理（DATABASE.md §保留策略），备份保留最近 14 份。

## 7. 与主站的边界

- 不改动主站现有表/页面逻辑；Radar 代码全部在新目录，共享的只有：i18n 框架、后台布局与认证、sitemap/robots 生成器（追加 radar 路由）、OG 图渲染函数、DeepSeek/TG 的环境变量与客户端封装。
- 主站 `content/*.json` 与 `radar.db` 互不引用；跨链导流（Track Record ↔ 叙事页）通过 slug 约定做单向链接。
