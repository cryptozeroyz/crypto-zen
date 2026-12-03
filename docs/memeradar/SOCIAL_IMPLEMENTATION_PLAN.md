# MemeRadar V0.3 — 社交情报引擎实施计划

> 节奏：5 个阶段，每阶段 = 可运行功能 + 测试 + 非技术验收步骤。全程不中断现有市场数据管线。
> 资源审查结论（2026-12-03）：VPS 内存余量 ~600MB、radar.db 1.8MB、CPU 常年 <5%——社交管线（30 分钟/轮、轻量 JSON 拉取）完全在余量内，**无需升级服务器**。

## 架构决策记录（ADR）

| 决策 | 选择 | 理由 |
|---|---|---|
| TG 接入方式 | **原生 Bot API Webhook**（不用 grammY） | 需求书说"若技术栈适合"——现有 Next 服务已有 webhook/secret/限流全套模式，grammY 是多余依赖；webhook 免轮询零常驻 |
| 社交 cron | 独立路由 `/api/radar/cron/social`，30 分钟/轮 | 与市场 15 分钟轮互不阻塞；独立失败域 |
| RSS 解析 | 自写 ~80 行轻量解析（正则提取 item/title/link/pubDate，禁外部实体） | 零新增依赖纪律；RSS 结构简单 |
| 适配器接口 | 统一 `SocialSourceAdapter`：```ts interface SocialSourceAdapter { platform: string; enabled(): boolean; collect(ctx): Promise<RawMention[]> }``` RawMention = {communityExternalId, externalId, authorRaw, text, publishedAt}，采集后统一走 sanitize→match→dedup→store | 所有源同一管线，新增源只写一个文件 |
| 匹配引擎 | 纯函数 `matchNarratives(text, rules[])` → narrative_id[]（关键词/别名/排除词/CA，大小写不敏感，CJK 友好） | 确定性、可单测、版本化 |

## 阶段 S1：适配器框架 + 模拟源（0.5 天）

- 迁移 6（全部 social_* 表）、适配器接口、匹配引擎纯函数、模拟适配器（fixture 驱动）、三层开关骨架、独立 cron 路由（只跑模拟源）。
- 验收：`npm test` 覆盖匹配引擎（多叙事命中/排除词/CA/大小写/CJK）与去重幂等；后台能看到 social_sources 表和开关；市场管线 24h 无回归。

## 阶段 S2：免费已授权源——GitHub + HN + RSS（1 天）

- 三个真实适配器 + 每源限流自约束 + 失败告警接入；`social_metrics_hourly` 聚合任务；每日清理任务（14 天片段/90 天小时聚合）。
- 白名单初始化：为 23+ 叙事生成初始匹配规则（从现有 keywords 派生）+ 管理员后台可编辑规则（叙事管理页加"社交规则"编辑）。
- 验收：连续 48h 采集成功率 ≥98%；抽 5 个叙事人工核对命中质量（误报率 <30% 则调 excluded 词）；VPS 内存增幅 <100MB。

## 阶段 S3：Social Score 引擎 + 候选发现（1 天）

- social-v0.1 打分（SCORING.md 全量实现：平台独立归一/覆盖权重/异常过滤/状态机）、30 分钟快照、Emerging Candidates 聚合任务、后台候选队列（转正/拒绝）。
- 验收：单测覆盖五因子/缺失 N/A/collecting 判定/爆发截断/重复丢弃；任一叙事能展示分数构成（factors_json）；候选队列正确排除 TG 来源词条进 LLM（本阶段 LLM 命名默认关闭）。

## 阶段 S4：前端 + 合规页（1 天）

- 详情页社交区块（Score/1h·24h·7d/Momentum/Breadth/历史走势图/来源覆盖率/更新时间）、首页 Market×Social 四象限（复用 RotationMatrix SVG 形态）、榜单行社交小指标、后台「社交合规」页（开关/白名单/采集量/删除日志）、方法页社交算法章节（social-v0.1 全文公开）、中英 i18n、SEO（详情页 description 纳入社交数据）。
- 验收：Lighthouse 无回归；矩阵图视觉验收（同轮动矩阵标准）；合规页三层开关逐一实测。

## 阶段 S5：Bluesky + Telegram（0.5 天，需创始人前置动作）

前置（创始人）：① Bluesky 注册 + App Password；② 决定 TG bot 方案 + 拉 bot 进白名单群并设管理员。
- Bluesky 适配器（searchPosts + App Password，30 分钟轮询增量）；TG webhook（secret 路径 + token 校验 + 白名单 + my_chat_member 退群自动停用）；两端接入统一管线。
- 验收：SECURITY §8 检查单全过；TG 群内发一条含关键词消息 → 30 分钟内计数 +1 且后台可见脱敏记录；退群测试 → 自动停用 + 删除日志。

## Reddit：仅交付适配器骨架 + 模拟测试（并入 S1），真实采集无限期搁置

理由见 SOURCES §3.1（新申请已关闭 + 2027-03 官方关停公开 API）。代码里 `SOCIAL_REDDIT_ENABLED` 默认 false 并注释启用条件。

## 里程碑与成本

| 周 | 里程碑 |
|---|---|
| W1 前半 | S1+S2：三个免费源在跑，命中数据入库 |
| W1 后半 | S3+S4：分数与前端上线（Market×Social 矩阵可见） |
| W2 | S5：Bluesky+TG（等创始人凭证），V0.3 完整交付 |

成本：新增月成本 < $1（见 SOURCES §4）；服务器 $0 增量。

## 回滚预案

每个阶段独立可回滚：`SOCIAL_ENGINE_ENABLED=false` 一键停全部社交功能（前端自动隐藏社交区块，市场功能零影响）；数据库新表独立前缀，极端情况可整表删除不影响主库其余部分。
