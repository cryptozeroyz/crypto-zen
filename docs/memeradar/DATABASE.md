# MemeRadar — 数据库设计（SQLite）

> 版本 v0.1 · 2026-12-02 · 状态：待创始人确认
> 引擎：SQLite 3（better-sqlite3，WAL 模式）。单文件 `data/radar.db`，已加入 .gitignore。
> 原则：单写者（仅 cron 路由写库）；所有查询走索引；软删除代替物理删除。

## 1. 表结构（DDL）

```sql
-- 叙事（人工种子 + AI 建议经审核后入库）
CREATE TABLE narratives (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,          -- 'ai-agents'
  name_en     TEXT NOT NULL,
  name_zh     TEXT NOT NULL,
  desc_en     TEXT NOT NULL DEFAULT '',      -- 管理员维护的静态介绍
  desc_zh     TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT 'other', -- 大类: ai/meme-chain/culture/political/...
  status      TEXT NOT NULL DEFAULT 'active',-- active | dormant | archived
  is_simulated INTEGER NOT NULL DEFAULT 0,   -- 1=演示数据，UI 必须打标
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 代币（跨叙事共享）
CREATE TABLE tokens (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  chain        TEXT NOT NULL,                -- dexscreener chainId
  address      TEXT NOT NULL,                -- 合约地址（统一小写存储，solana 除外）
  symbol       TEXT NOT NULL,
  name         TEXT NOT NULL,
  image_url    TEXT,                         -- 仅允许白名单 CDN 域名
  pair_address TEXT,                         -- 流动性最好的主池
  first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_simulated INTEGER NOT NULL DEFAULT 0,
  UNIQUE (chain, address)
);

-- 叙事 ↔ 代币（多对多，带相关度与来源）
CREATE TABLE narrative_tokens (
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  token_id     INTEGER NOT NULL REFERENCES tokens(id),
  relevance    REAL NOT NULL DEFAULT 1.0,    -- 0~1，AI 置信度或人工设定
  source       TEXT NOT NULL DEFAULT 'ai',   -- ai | manual
  reviewed     INTEGER NOT NULL DEFAULT 0,   -- 0=待审核 1=已审核（manual 恒为 1）
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  removed_at   TEXT,                          -- 软删除
  PRIMARY KEY (narrative_id, token_id)
);
CREATE INDEX idx_nt_token ON narrative_tokens(token_id) WHERE removed_at IS NULL;

-- 代币行情快照（15 分钟粒度，保留 30 天；每日聚合后长期保留日线）
CREATE TABLE token_snapshots (
  token_id   INTEGER NOT NULL REFERENCES tokens(id),
  ts         INTEGER NOT NULL,               -- unix 秒
  price_usd  REAL,
  mcap       REAL,
  volume_24h REAL,
  liquidity  REAL,
  change_24h REAL,
  boosts     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (token_id, ts)
) WITHOUT ROWID;
CREATE TABLE token_daily (                    -- 长期保留的日线聚合
  token_id INTEGER NOT NULL,
  day      TEXT NOT NULL,                     -- 'YYYY-MM-DD' (UTC)
  close_price REAL, mcap REAL, volume_24h REAL, liquidity REAL,
  PRIMARY KEY (token_id, day)
) WITHOUT ROWID;

-- 叙事热度快照（30 分钟粒度，长期保留）
CREATE TABLE narrative_heat_snapshots (
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  ts           INTEGER NOT NULL,
  heat         REAL NOT NULL,                 -- 0~100
  lifecycle    TEXT NOT NULL,                 -- emerging|heating|peaking|cooling|dormant
  volume_24h   REAL, mcap_sum REAL, liquidity_sum REAL,
  token_count  INTEGER, boost_count INTEGER,
  factors_json TEXT NOT NULL DEFAULT '{}',    -- 各因子分量，解释「为什么」
  PRIMARY KEY (narrative_id, ts)
) WITHOUT ROWID;

-- 生命周期迁移事件（推送与图表标注用）
CREATE TABLE lifecycle_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  from_state   TEXT NOT NULL,
  to_state     TEXT NOT NULL,
  ts           INTEGER NOT NULL,
  notified     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_lc_unsent ON lifecycle_events(notified) WHERE notified = 0;

-- AI 内容（摘要 + 简报，统一一张表；保留全部历史版本）
CREATE TABLE ai_contents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL,                 -- 'summary' | 'brief'
  ref_slug     TEXT,                          -- kind=summary → narrative slug；brief → NULL
  lang         TEXT NOT NULL,                 -- 'en' | 'zh'
  content      TEXT NOT NULL,
  facts_json   TEXT NOT NULL,                 -- 生成时使用的数据快照（可追溯）
  model        TEXT NOT NULL,                 -- 'deepseek-flash'
  data_asof    TEXT NOT NULL,                 -- 数据截止时间，页面展示
  brief_date   TEXT,                          -- kind=brief → 'YYYY-MM-DD'
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_ai_latest ON ai_contents(kind, ref_slug, lang, created_at DESC);

-- 用户（Telegram 登录）与关注列表
CREATE TABLE users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  tg_id      INTEGER NOT NULL UNIQUE,
  username   TEXT,
  first_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);
CREATE TABLE watchlist (
  user_id      INTEGER NOT NULL REFERENCES users(id),
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  alert_enabled INTEGER NOT NULL DEFAULT 1,   -- 是否接收该叙事异动私聊
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, narrative_id)
);

-- Telegram 频道/私聊推送记录
CREATE TABLE push_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,                   -- brief | alert | admin-alert
  target     TEXT NOT NULL,                   -- channel | tg_id
  ref_id     TEXT,                            -- 关联对象（date / lifecycle_event id）
  status     TEXT NOT NULL,                   -- ok | failed
  error      TEXT,
  sent_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 采集日志（每次 cron 一条，排障与可用率统计）
CREATE TABLE ingest_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  source    TEXT NOT NULL,                    -- dexscreener | geckoterminal | deepseek
  items     INTEGER NOT NULL DEFAULT 0,
  ok        INTEGER NOT NULL,
  error     TEXT,
  duration_ms INTEGER,
  ran_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_ingest_time ON ingest_log(ran_at DESC);
```

## 2. 容量估算与保留策略

| 表 | 增速估算 | 保留策略 |
|---|---|---|
| token_snapshots | 500 代币 × 96 条/日 ≈ 4.8 万行/日（~5MB） | 原始 15 分钟粒度保留 **30 天**，每日 cron 聚合进 `token_daily` 后删除过期行 |
| token_daily | 500 × 1 行/日 | 永久（体积可忽略） |
| narrative_heat_snapshots | 50 叙事 × 48 条/日 ≈ 2400 行/日 | 原始粒度保留 90 天，之后按日抽稀 |
| ai_contents | ≤ 100 条/日 | 永久（简报与摘要历史是内容资产） |
| 其余 | 微量 | 永久 |

稳态体积预计 **< 500MB**，2GB 内存 VPS 无压力。每日备份（见 DEPLOYMENT.md）。

## 3. 数据一致性与安全约束

- **真实/模拟隔离**：所有面向用户的查询强制 `is_simulated = 0`，除非请求显式带 `?demo=1`（且页面显示 "Sample data" 横幅）。测试 fixture 一律 `is_simulated=1`。
- **时间戳**：数据库统一存 UTC（unix 秒或 ISO8601 UTC）；展示层转 UTC+8（沿用主站约定）。
- **地址规范**：EVM 地址入库前 `toLowerCase()`；Solana 地址保持原样（大小写敏感）。`(chain, address)` 唯一约束防重复。
- **迁移**：`migrations.ts` 维护有序 SQL 列表，启动时按 `PRAGMA user_version` 幂等执行；禁止手工改库不改迁移。
- **写库纪律**：只有 `cron/*` 与 `admin` 路由可写；页面与公开 API 只读连接（better-sqlite3 `readonly: true`）。
- **备份**：见 DEPLOYMENT.md §备份与恢复；恢复演练是上线验收项之一。
