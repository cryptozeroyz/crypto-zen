/**
 * migrations.ts —— MemeRadar SQLite 迁移（幂等）
 * 有序 SQL 列表，按 PRAGMA user_version 执行；只增不改，禁止手工改库。
 * 表结构权威定义见 docs/memeradar/DATABASE.md。
 */

import type Database from "better-sqlite3";

/** 版本 1：初始全量表结构（叙事/代币/快照/热度/AI内容/用户/推送/日志 + 内部 kv） */
const MIGRATION_1 = `
CREATE TABLE narratives (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name_en     TEXT NOT NULL,
  name_zh     TEXT NOT NULL,
  desc_en     TEXT NOT NULL DEFAULT '',
  desc_zh     TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT 'other',
  status      TEXT NOT NULL DEFAULT 'active',
  is_simulated INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE tokens (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  chain        TEXT NOT NULL,
  address      TEXT NOT NULL,
  symbol       TEXT NOT NULL,
  name         TEXT NOT NULL,
  image_url    TEXT,
  pair_address TEXT,
  first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_simulated INTEGER NOT NULL DEFAULT 0,
  UNIQUE (chain, address)
);

CREATE TABLE narrative_tokens (
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  token_id     INTEGER NOT NULL REFERENCES tokens(id),
  relevance    REAL NOT NULL DEFAULT 1.0,
  source       TEXT NOT NULL DEFAULT 'ai',
  reviewed     INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  removed_at   TEXT,
  PRIMARY KEY (narrative_id, token_id)
);
CREATE INDEX idx_nt_token ON narrative_tokens(token_id) WHERE removed_at IS NULL;

CREATE TABLE token_snapshots (
  token_id   INTEGER NOT NULL REFERENCES tokens(id),
  ts         INTEGER NOT NULL,
  price_usd  REAL,
  mcap       REAL,
  volume_24h REAL,
  liquidity  REAL,
  change_24h REAL,
  boosts     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (token_id, ts)
) WITHOUT ROWID;
CREATE INDEX idx_snap_ts ON token_snapshots(ts);

CREATE TABLE token_daily (
  token_id INTEGER NOT NULL,
  day      TEXT NOT NULL,
  close_price REAL, mcap REAL, volume_24h REAL, liquidity REAL,
  PRIMARY KEY (token_id, day)
) WITHOUT ROWID;

CREATE TABLE narrative_heat_snapshots (
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  ts           INTEGER NOT NULL,
  heat         REAL NOT NULL,
  lifecycle    TEXT NOT NULL,
  volume_24h   REAL, mcap_sum REAL, liquidity_sum REAL,
  token_count  INTEGER, boost_count INTEGER,
  factors_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (narrative_id, ts)
) WITHOUT ROWID;

CREATE TABLE lifecycle_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  narrative_id INTEGER NOT NULL REFERENCES narratives(id),
  from_state   TEXT NOT NULL,
  to_state     TEXT NOT NULL,
  ts           INTEGER NOT NULL,
  notified     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_lc_unsent ON lifecycle_events(notified) WHERE notified = 0;

CREATE TABLE ai_contents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL,
  ref_slug     TEXT,
  lang         TEXT NOT NULL,
  content      TEXT NOT NULL,
  facts_json   TEXT NOT NULL,
  model        TEXT NOT NULL,
  data_asof    TEXT NOT NULL,
  brief_date   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_ai_latest ON ai_contents(kind, ref_slug, lang, created_at DESC);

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
  alert_enabled INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, narrative_id)
);

CREATE TABLE push_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,
  target     TEXT NOT NULL,
  ref_id     TEXT,
  status     TEXT NOT NULL,
  error      TEXT,
  sent_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE ingest_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  source    TEXT NOT NULL,
  items     INTEGER NOT NULL DEFAULT 0,
  ok        INTEGER NOT NULL,
  error     TEXT,
  duration_ms INTEGER,
  ran_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_ingest_time ON ingest_log(ran_at DESC);

-- 内部键值状态（连续失败计数、上次清理时间等；DATABASE.md 之外的实现细节）
CREATE TABLE radar_kv (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

/** 版本 2：分类状态（pending/done/skipped）+ 叙事关键词（分类提示词用） */
const MIGRATION_2 = `
ALTER TABLE tokens ADD COLUMN classify_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE tokens ADD COLUMN classify_attempted_at TEXT;
CREATE INDEX idx_tokens_classify ON tokens(classify_status) WHERE is_simulated = 0;
ALTER TABLE narratives ADD COLUMN keywords TEXT NOT NULL DEFAULT '';
`;

/** 版本 3：代币封禁标记（垃圾/貔貅币一键删除：全叙事除名 + 停止采集与计分，可恢复） */
const MIGRATION_3 = `
ALTER TABLE tokens ADD COLUMN banned INTEGER NOT NULL DEFAULT 0;
`;

/** 版本 4：快照来源标记（dex/gecko/codex），数据可信度指标用；历史行 NULL 视为 dex */
const MIGRATION_4 = `
ALTER TABLE token_snapshots ADD COLUMN source TEXT;
`;

/** 版本 5：用户反馈/分类纠错（批次 C） */
const MIGRATION_5 = `
CREATE TABLE feedback (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  kind            TEXT NOT NULL DEFAULT 'other',
  narrative_slug  TEXT,
  token_address   TEXT,
  message         TEXT NOT NULL,
  contact         TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  resolved        INTEGER NOT NULL DEFAULT 0
);
`;

/** 版本 6：V0.3 社交情报引擎（SOCIAL_DATABASE.md 的权威 DDL） */
const MIGRATION_6 = `
CREATE TABLE social_sources (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  platform    TEXT NOT NULL,
  enabled     INTEGER NOT NULL DEFAULT 0,
  config_json TEXT NOT NULL DEFAULT '{}',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (platform)
);
CREATE TABLE social_communities (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  platform     TEXT NOT NULL,
  external_id  TEXT NOT NULL,
  display_name TEXT NOT NULL,
  enabled      INTEGER NOT NULL DEFAULT 1,
  authorized_by TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (platform, external_id)
);
CREATE TABLE social_match_rules (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  narrative_id  INTEGER NOT NULL REFERENCES narratives(id),
  keywords      TEXT NOT NULL DEFAULT '',
  aliases       TEXT NOT NULL DEFAULT '',
  excluded      TEXT NOT NULL DEFAULT '',
  token_addresses TEXT NOT NULL DEFAULT '',
  projects      TEXT NOT NULL DEFAULT '',
  version       INTEGER NOT NULL DEFAULT 1,
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (narrative_id)
);
CREATE TABLE social_mentions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  platform      TEXT NOT NULL,
  community_id  INTEGER NOT NULL REFERENCES social_communities(id),
  narrative_id  INTEGER REFERENCES narratives(id),
  external_id   TEXT,
  author_hash   TEXT,
  matched_term  TEXT NOT NULL,
  excerpt       TEXT,
  published_at  INTEGER NOT NULL,
  fetched_at    INTEGER NOT NULL,
  UNIQUE (platform, community_id, external_id)
);
CREATE INDEX idx_mentions_narrative ON social_mentions(narrative_id, published_at);
CREATE INDEX idx_mentions_term ON social_mentions(matched_term, published_at);
CREATE TABLE social_metrics_hourly (
  narrative_id   INTEGER NOT NULL,
  platform       TEXT NOT NULL,
  hour_ts        INTEGER NOT NULL,
  mentions       INTEGER NOT NULL DEFAULT 0,
  unique_authors INTEGER NOT NULL DEFAULT 0,
  communities    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (narrative_id, platform, hour_ts)
) WITHOUT ROWID;
CREATE TABLE social_metrics_daily (
  narrative_id   INTEGER NOT NULL,
  platform       TEXT NOT NULL,
  day            TEXT NOT NULL,
  mentions       INTEGER NOT NULL DEFAULT 0,
  unique_authors INTEGER NOT NULL DEFAULT 0,
  communities    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (narrative_id, platform, day)
) WITHOUT ROWID;
CREATE TABLE social_score_snapshots (
  narrative_id INTEGER NOT NULL,
  ts           INTEGER NOT NULL,
  score        REAL,
  state        TEXT NOT NULL,
  factors_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (narrative_id, ts)
) WITHOUT ROWID;
CREATE TABLE emerging_candidates (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  term         TEXT NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'term',
  sources_json TEXT NOT NULL DEFAULT '{}',
  communities  INTEGER NOT NULL DEFAULT 0,
  first_seen   INTEGER NOT NULL,
  last_seen    INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'new',
  narrative_id INTEGER,
  UNIQUE (term)
);
CREATE TABLE social_purge_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  scope      TEXT NOT NULL,
  deleted    INTEGER NOT NULL,
  ran_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const MIGRATIONS: string[] = [MIGRATION_1, MIGRATION_2, MIGRATION_3, MIGRATION_4, MIGRATION_5, MIGRATION_6];

/** 按 user_version 幂等执行迁移 */
export function runMigrations(db: Database.Database): void {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}
