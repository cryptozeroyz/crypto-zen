/**
 * db.ts —— MemeRadar SQLite 连接（better-sqlite3，WAL，单写者）
 * 生产库路径由 RADAR_DB_PATH 指定（VPS 上必须指向应用目录之外，
 * 否则部署 rsync --delete 会清掉数据）；本地默认 ./data/radar.db。
 * globalThis 缓存避免 Next.js 开发热重载反复开连接。
 */

import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { runMigrations } from "./migrations";

/** 打开（必要时创建）一个库并跑迁移；测试可传 ":memory:" */
export function createRadarDb(file: string): Database.Database {
  if (file !== ":memory:") {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  runMigrations(db);
  return db;
}

const globalForDb = globalThis as unknown as { __radarDb?: Database.Database };

export function radarDb(): Database.Database {
  if (!globalForDb.__radarDb) {
    const file =
      process.env.RADAR_DB_PATH || path.join(process.cwd(), "data", "radar.db");
    globalForDb.__radarDb = createRadarDb(file);
  }
  return globalForDb.__radarDb;
}

/* ---------- radar_kv 小工具（连续失败计数 / 上次清理时间等内部状态） ---------- */

export function kvGet(db: Database.Database, key: string): string | null {
  const row = db.prepare("SELECT value FROM radar_kv WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function kvSet(db: Database.Database, key: string, value: string): void {
  db.prepare(
    "INSERT INTO radar_kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}

/* ---------- 采集日志 ---------- */

export interface IngestLogRow {
  id: number;
  source: string;
  items: number;
  ok: number;
  error: string | null;
  duration_ms: number | null;
  ran_at: string;
}

export function logIngest(
  db: Database.Database,
  entry: { source: string; items: number; ok: boolean; error?: string; durationMs?: number }
): void {
  db.prepare(
    "INSERT INTO ingest_log (source, items, ok, error, duration_ms) VALUES (?, ?, ?, ?, ?)"
  ).run(entry.source, entry.items, entry.ok ? 1 : 0, entry.error ?? null, entry.durationMs ?? null);
}

export function recentIngestLogs(db: Database.Database, limit = 20): IngestLogRow[] {
  return db
    .prepare("SELECT * FROM ingest_log ORDER BY id DESC LIMIT ?")
    .all(Math.min(limit, 100)) as IngestLogRow[];
}

/** 最近一次成功采集时间（unix 秒），无记录返回 null */
export function lastOkIngestAt(db: Database.Database): number | null {
  const row = db
    .prepare("SELECT ran_at FROM ingest_log WHERE ok = 1 ORDER BY id DESC LIMIT 1")
    .get() as { ran_at: string } | undefined;
  if (!row) return null;
  return Math.floor(new Date(row.ran_at + "Z").getTime() / 1000);
}
