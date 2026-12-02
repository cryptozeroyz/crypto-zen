/**
 * radar-backup.mjs —— MemeRadar SQLite 每日备份
 * 用 better-sqlite3 的在线 backup API（不锁库），gzip 压缩，本地保留最近 14 份。
 * crontab：30 3 * * * cd /home/crypto/app && node scripts/radar-backup.mjs >> /var/log/radar-backup.log 2>&1
 * 环境变量：RADAR_DB_PATH（库文件）、RADAR_BACKUP_DIR（备份目录，默认 /home/crypto/backups）
 */

import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const DB_PATH = process.env.RADAR_DB_PATH || path.join(process.cwd(), "data", "radar.db");
const BACKUP_DIR = process.env.RADAR_BACKUP_DIR || "/home/crypto/backups";
const KEEP = 14;

if (!fs.existsSync(DB_PATH)) {
  console.error(`[radar-backup] 数据库不存在：${DB_PATH}`);
  process.exit(1);
}
fs.mkdirSync(BACKUP_DIR, { recursive: true });

const day = new Date().toISOString().slice(0, 10);
const tmp = path.join(BACKUP_DIR, `radar-${day}.db`);
const gz = `${tmp}.gz`;

const db = new Database(DB_PATH, { readonly: true });
await db.backup(tmp);
db.close();

const buf = fs.readFileSync(tmp);
fs.writeFileSync(gz, zlib.gzipSync(buf, { level: 9 }));
fs.unlinkSync(tmp);

/* 保留最近 KEEP 份 */
const files = fs
  .readdirSync(BACKUP_DIR)
  .filter((f) => /^radar-\d{4}-\d{2}-\d{2}\.db\.gz$/.test(f))
  .sort();
for (const f of files.slice(0, Math.max(0, files.length - KEEP))) {
  fs.unlinkSync(path.join(BACKUP_DIR, f));
  console.log(`[radar-backup] 清理旧备份 ${f}`);
}

const size = (fs.statSync(gz).size / 1024 / 1024).toFixed(2);
console.log(`[radar-backup] ${day} 备份完成：${gz}（${size} MB，库 ${(buf.length / 1024 / 1024).toFixed(2)} MB）`);
