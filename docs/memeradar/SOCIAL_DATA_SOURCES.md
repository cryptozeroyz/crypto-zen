# MemeRadar V0.3 — 社交数据源核实报告

> 核实日期：2026-12-03 · 每项含：接入方式 / 授权范围 / 限流 / 成本 / 商业使用条件 / 启用门槛
> 总原则：**未获得相应数据访问与用途授权的源默认禁用**；本表是唯一事实来源，新增源必须先登记。

## 1. 默认启用（免费 + 授权明确）

### 1.1 GitHub API
| 项 | 核实结果 |
|---|---|
| 接入 | REST（`api.github.com`），PAT 或 GitHub App Token |
| 授权 | 公开仓库元数据（stars/issues/commits/releases），ToS 允许合理使用并要求遵守限流 |
| 限流 | 认证 5,000 次/小时（我们用量 <200/时） |
| 成本 | $0 |
| 商业使用 | 允许（不转售原始数据、遵守限流与署名惯例） |
| 用途 | 叙事关联项目的开发活跃度信号（commits/releases/stars 增长）——「项目在不在干活」 |

### 1.2 Hacker News（官方 Firebase API + Algolia 镜像）
| 项 | 核实结果 |
|---|---|
| 接入 | 官方 `hacker-news.firebaseio.com/v0`（免费无 Key）+ `hn.algolia.com/api/v1/search?query=`（免费无 Key） |
| 授权 | 官方公开 API；Algolia 镜像为 HN 官方合作镜像，公开免费 |
| 限流 | 无硬性公布限制，社区惯例 ≤1 万请求/时；我们 <100/时 |
| 成本 | $0 |
| 用途 | 英文技术圈的叙事早期信号（AI/infra 类叙事尤其敏感） |

### 1.3 RSS（白名单制）
| 项 | 核实结果 |
|---|---|
| 接入 | 标准 RSS/Atom 解析（自建轻量解析器，不引重依赖） |
| 授权 | RSS 本身就是发布者主动提供的订阅格式；逐源遵守其 robots/条款；**仅管理员手动添加的源**才启用 |
| 成本 | $0 |
| 注意 | Reddit 官方 RSS 已于 2026-11-13 停止（[来源](https://www.xpoz.ai/blog/guides/reddit-api-pricing-tiers-and-alternatives/)），不可作为 Reddit 替代通道 |
| 用途 | 项目官博/基金会公告/链上治理提案等一手信息源 |

## 2. 待创始人提供凭证后启用（免费）

### 2.1 Bluesky（AT Protocol）
| 项 | 核实结果 |
|---|---|
| 接入 | XRPC HTTPS API；公开只读端点走 `public.api.bsky.app`（免登录，带缓存）；**关键词搜索 `app.bsky.feed.searchPosts` 需鉴权**（App Password） |
| 授权 | 协议开放，官方文档明确支持第三方构建；公开数据免登录读取被官方文档明示允许（[参考](https://postgate.studio/blog/bluesky-api)） |
| 限流 | 3,000 请求/5 分钟/IP（[PDS 限制](https://marketingskills.directory/apis/bluesky-atproto-api/)）；我们用 <100/时 |
| 成本 | **$0，无付费档**（[2026 定价核实](https://www.blotato.com/blog/bluesky-api-pricing)） |
| 商业使用 | 无限制条款（读公开数据）；写入限制与本项目无关 |
| 门槛 | 创始人注册 Bluesky 账号 → 设置 → App Passwords 生成一个专用密码（2 分钟） |
| 用途 | 英文 crypto 社区讨论的主阵地之一，作为 X 的免费替代信号 |

### 2.2 Telegram（Bot API · 白名单群）
| 项 | 核实结果 |
|---|---|
| 接入 | 现有 @Zenmemeradarbot（或新建专用 bot）+ **Webhook**（复用现有 Next 服务，不引 grammY 依赖——见 IMPLEMENTATION_PLAN 的 ADR） |
| 授权边界 | **仅采集 bot 被明确加入、且群主（管理员）同意的群**。Bot 默认隐私模式只能看到命令；需群主将 bot 设为管理员或关闭隐私模式——这个动作本身就是授权行为 |
| 采集内容 | 仅提取：命中关键词/CA 的**统计指标**（次数、独立作者哈希、时间戳）；不存消息全文（只存 ≤80 字符命中片段用于后台核查，14 天自动删除） |
| 红线 | 不采集私聊；不用个人账号 Session（Telethon/MTProto 一律禁止）；原始消息**不送 LLM**（除非获得平台与群权利人明确书面许可） |
| 限流/成本 | Bot API 免费；接收消息无限制（Webhook 推送） |
| 门槛 | 创始人把 bot 拉进白名单群并设管理员；后台把群加入 `social_communities` 白名单（双开关缺一不可） |

## 3. 默认禁用（授权未获得 / 成本不符）

### 3.1 Reddit ⛔
| 项 | 核实结果（2026-12-03，多源交叉） |
|---|---|
| 免费档现状 | 仅限**已获批**的非商业用途（100 QPM/OAuth client）；**2026-10-31 起停止接受新申请**（[来源](https://bigideasdb.com/reddit-api-pricing)） |
| 商业用途 | 需书面批准 + 合同，约 $0.24/千次调用、捆绑档约 $12,000/月（[来源](https://www.socialcrawl.dev/blog/reddit-data-api-2026)）；审批 2-4 周且不保证通过 |
| 更坏消息 | 官方已宣布 **2027-03 关停公开 Data API**，RSS 已于 2026-11-13 停止（[来源](https://www.xpoz.ai/blog/guides/reddit-api-pricing-tiers-and-alternatives/)） |
| 结论 | **只交付适配器 + 模拟数据测试**，真实采集保持禁用；鉴于官方关停时间表，建议**无限期搁置**，不投入审批流程 |
| 红线复述 | 不走非官方接口/代理池/网页抓取绕过（法律与账号风险均不可接受） |

### 3.2 X (Twitter) ⛔ 未来项
按量计费（读 ~$0.005/条，[此前已核实](https://www.outstand.so/blog/x-api-pricing)）。当前社交信号由 Bluesky + TG + HN 覆盖，X 列入「有收入后再评估」。

## 4. 成本汇总

| 项 | 月成本 |
|---|---|
| GitHub / HN / RSS / Bluesky / Telegram Bot | **$0** |
| 新增 LLM 调用（Emerging 词条命名，可选） | ≤ $0.5（仅聚合词条，非原文） |
| **V0.3 合计** | **< $1/月**，不触碰 $50 红线 |

## 5. 数据源登记纪律

新增任何社交源必须先在本文档登记：接入方式 / 授权依据（附链接）/ 限流 / 成本 / 商业条款 / 谁批准的。没有登记行的源，代码里的适配器必须处于 disabled。
