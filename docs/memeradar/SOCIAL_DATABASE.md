# MemeRadar V0.3 — 社交数据库设计（SQLite 迁移 6）

> 沿用现有 radar.db（WAL、单写者、备份体系全部复用）。所有新表以 `social_` 前缀隔离。
> 设计原则：原始片段短保留、聚合长保留、作者只存轮换盐哈希、源可整体删除。

## 1. DDL（Migration 6）

```sql
-- 数据源注册与开关（双开关之一；另一层是环境变量）
CREATE TABLE social_sources (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  platform    TEXT NOT NULL,              -- github | hackernews | rss | bluesky | telegram | reddit
  enabled     INTEGER NOT NULL DEFAULT 0, -- 默认禁用！登记≠启用
  config_json TEXT NOT NULL DEFAULT '{}', -- 源级配置（如 RSS 轮询间隔）
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (platform)
);

-- 社区白名单（群 / subreddit / RSS 源 / GitHub 仓库 / Bluesky 查询集）
CREATE TABLE social_communities (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  platform     TEXT NOT NULL,
  external_id  TEXT NOT NULL,             -- chat_id / sub 名 / feed url / owner:repo
  display_name TEXT NOT NULL,
  enabled      INTEGER NOT NULL DEFAULT 1,
  authorized_by TEXT,                     -- 授权记录（如 "founder 2026-12-05 拉 bot 入群"）
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (platform, external_id)
);

-- 叙事匹配规则（在现有 narratives.keywords 基础上扩展）
CREATE TABLE social_match_rules (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  narrative_id  INTEGER NOT NULL REFERENCES narratives(id),
  keywords      TEXT NOT NULL DEFAULT '',  -- 逗号分隔；命中即关联
  aliases       TEXT NOT NULL DEFAULT '',  -- 别名（大小写不敏感）
  excluded      TEXT NOT NULL DEFAULT '',  -- 排除词（命中则丢弃，防误报：如 "apple" 排除水果语境）
  token_addresses TEXT NOT NULL DEFAULT '',-- 相关合约地址（CA 命中=最强信号）
  projects      TEXT NOT NULL DEFAULT '',  -- 相关项目名（GitHub repo / 官网域名）
  version       INTEGER NOT NULL DEFAULT 1,-- 规则版本：改规则 bump，指标可追溯口径
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (narrative_id)
);

-- 命中事件（最小化存储：指标 + 短片段 + 哈希；14 天清理）
CREATE TABLE social_mentions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  platform      TEXT NOT NULL,
  community_id  INTEGER NOT NULL REFERENCES social_communities(id),
  narrative_id  INTEGER REFERENCES narratives(id),  -- NULL = 未命中现有叙事（进候选统计）
  external_id   TEXT,                     -- 消息/条目 id：去重键（重复消息过滤）
  author_hash   TEXT,                     -- sha256(platform+author+日轮换盐)
  matched_term  TEXT NOT NULL,            -- 命中的关键词/CA（≤40 字符）
  excerpt       TEXT,                     -- ≤120 字符片段，14 天清除
  published_at  INTEGER NOT NULL,         -- unix 秒
  fetched_at    INTEGER NOT NULL,
  UNIQUE (platform, community_id, external_id)
);
CREATE INDEX idx_mentions_narrative ON social_mentions(narrative_id, published_at);
CREATE INDEX idx_mentions_term ON social_mentions(matched_term, published_at);

-- 小时级聚合（90 天；之后聚合进日表）
CREATE TABLE social_metrics_hourly (
  narrative_id   INTEGER NOT NULL,
  platform       TEXT NOT NULL,
  hour_ts        INTEGER NOT NULL,        -- 整点 unix
  mentions       INTEGER NOT NULL DEFAULT 0,
  unique_authors INTEGER NOT NULL DEFAULT 0,
  communities    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (narrative_id, platform, hour_ts)
) WITHOUT ROWID;

-- 日级聚合（永久）
CREATE TABLE social_metrics_daily (
  narrative_id   INTEGER NOT NULL,
  platform       TEXT NOT NULL,
  day            TEXT NOT NULL,
  mentions       INTEGER NOT NULL DEFAULT 0,
  unique_authors INTEGER NOT NULL DEFAULT 0,
  communities    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (narrative_id, platform, day)
) WITHOUT ROWID;

-- Social Attention Score 快照（与 heat 完全独立）
CREATE TABLE social_score_snapshots (
  narrative_id INTEGER NOT NULL,
  ts           INTEGER NOT NULL,
  score        REAL,                       -- NULL = N/A（缺失不记 0！）
  state        TEXT NOT NULL,              -- ok | collecting | n/a
  factors_json TEXT NOT NULL DEFAULT '{}', -- 分量 + coverage + algo 版本
  PRIMARY KEY (narrative_id, ts)
) WITHOUT ROWID;

-- 新叙事候选（跨社区高频但未匹配现有叙事）
CREATE TABLE emerging_candidates (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  term         TEXT NOT NULL,              -- 词条或 CA
  kind         TEXT NOT NULL DEFAULT 'term', -- term | ca
  sources_json TEXT NOT NULL DEFAULT '{}', -- 各平台计数 {github:3, telegram:12,...}
  communities  INTEGER NOT NULL DEFAULT 0,
  first_seen   INTEGER NOT NULL,
  last_seen    INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'new',-- new | approved | rejected | watching
  narrative_id INTEGER,                    -- approved 后关联
  UNIQUE (term)
);

-- TG 原文片段的删除执行日志（合规审计）
CREATE TABLE social_purge_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  scope      TEXT NOT NULL,                -- retention | community:<id> | platform:<name>
  deleted    INTEGER NOT NULL,
  ran_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
```

## 2. 关键设计说明

- **去重**：`(platform, community_id, external_id)` 唯一约束 = 重复消息过滤（同一消息被 webhook 重推/轮询重复拉取时幂等）。
- **一事件多叙事**：`social_mentions.narrative_id` 存主叙事；多叙事命中时写多条 mention（每叙事一条，共享 external_id 前缀区分 `extid#nid`），全局统计（如「全站总提及」）按 external_id 去重——防止重复计数（PRD 四-2 要求）。
- **N/A 语义**：`social_score_snapshots.score` 允许 NULL + `state` 字段区分 `collecting`（样本不足）与 `n/a`（源不可用）。前端渲染 N/A，**绝不用 0 冒充**。
- **作者隐私**：只存 `author_hash`（日轮换盐，见 COMPLIANCE §1），跨天不可关联，无法反推个人。
- **容量估算**：10 个白名单社区 × 每小时 ~50 命中 × 24h ≈ 1.2 万 mention/天（~2MB），14 天滚动 ≈ 30MB；聚合层可忽略。SQLite 无压力。

## 3. 保留与清理（挂入现有每日 cleanup 步骤）

1. `DELETE FROM social_mentions WHERE fetched_at < now-14d`（同时记 purge_log）
2. 小时聚合 >90 天 → 聚合进 daily 后删除
3. 社区退群/停用 → `DELETE FROM social_mentions WHERE community_id=?` + purge_log
