#!/usr/bin/env bash
# radar-cron.sh —— crontab 入口：从 .env 读取 RADAR_CRON_SECRET 后调用本机 cron 路由
# 用法：radar-cron.sh <step>   例：radar-cron.sh ingest
# 密钥不出现在 crontab 与进程列表中（从 env 文件读取，文件权限 600）。
set -euo pipefail

STEP="${1:?用法: radar-cron.sh <step>，如 ingest}"
ENV_FILE="${RADAR_ENV_FILE:-/home/crypto/app/.env}"

SECRET=$(grep -E '^RADAR_CRON_SECRET=' "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d '\r' || true)
if [ -z "$SECRET" ]; then
  echo "[radar-cron] RADAR_CRON_SECRET 未在 $ENV_FILE 配置" >&2
  exit 1
fi

curl -sf -m 280 -H "Authorization: Bearer $SECRET" "http://127.0.0.1:3000/api/radar/cron/$STEP"
echo ""
