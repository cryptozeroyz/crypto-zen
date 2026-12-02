# MemeRadar — 部署与运维手册

> 版本 v0.1 · 2026-12-02 · 状态：待创始人确认
> 目标：复用主站现有 VPS/CI，不新增服务器；所有操作文档化，非技术人员可按章节照做。

## 1. 环境总览

| 项 | 值 |
|---|---|
| 服务器 | 现有 Ubuntu VPS（2 核 2GB，与主站同机） |
| 应用 | 主站同一 Next.js 实例（pm2 管理），Radar 为其子路由 |
| 反向代理 | Caddy（`/etc/caddy/Caddyfile`，reverse_proxy 默认带 X-Forwarded-For） |
| 数据库 | `data/radar.db`（SQLite，WAL） |
| 定时任务 | 系统 crontab → `curl` 本机 Next 路由 |
| CI/CD | 沿用现有 GitHub Actions：push main → 构建 → rsync → pm2 reload |

## 2. 环境变量（`.env.production`，权限 600，绝不进 git）

```bash
# —— 以下为主站已有，复用 ——
DEEPTIME_API_KEY=...   # DeepTime 网关（全站 AI 统一入口）
ADMIN_PASSWORD=...
TG_BOT_TOKEN=...

# —— MemeRadar 新增 ——
RADAR_CRON_SECRET=<openssl rand -hex 32 生成>
TG_CHANNEL_ID=@your_channel            # 简报频道
TG_ADMIN_CHAT_ID=<创始人的 chat_id>     # 告警私聊
RADAR_DB_PATH=/srv/crypto-zen/data/radar.db
```

新增变量的生效流程：SSH 上 VPS → 编辑 `.env.production` → `pm2 reload crypto-zen --update-env`。

## 3. 定时任务（VPS `crontab -e`）

```cron
# 每 15 分钟：采集（包装脚本从 .env 读密钥，密钥不进 crontab；已安装 ✓）
*/15 * * * * bash /home/crypto/app/scripts/radar-cron.sh ingest >> /var/log/radar-cron.log 2>&1

# 每日 03:30：数据库备份（source .env 拿 RADAR_DB_PATH；已安装 ✓）
30 3 * * * cd /home/crypto/app && set -a && . ./.env && set +a && node scripts/radar-backup.mjs >> /var/log/radar-backup.log 2>&1

# 阶段 4 追加：每日 08:00（UTC+8）生成简报、08:30 推送
# 0 8 * * *  bash /home/crypto/app/scripts/radar-cron.sh "brief?step=generate" >> /var/log/radar-cron.log 2>&1
# 30 8 * * * bash /home/crypto/app/scripts/radar-cron.sh "brief?step=push" >> /var/log/radar-cron.log 2>&1
```

> 实际环境备注（2026-12-02 安装时修正）：反代是 **Caddy**（reverse_proxy 默认带
> X-Forwarded-For，cron 路由的"公网 404"依赖它）；应用目录 `/home/crypto/app`，
> 数据库在 `/home/crypto/data/radar.db`（应用目录之外，rsync --delete 碰不到），
> 备份目录 `/home/crypto/backups`。radar-cron.sh 需要 bash 显式调用（git 在
> Windows 下不保留可执行位）。

cron 路由仅接受 localhost + Bearer（见 SECURITY.md §4），公网触发无效。

## 4. 备份与恢复

**`scripts/radar-backup.sh`（每日）**：
1. `sqlite3 data/radar.db ".backup '/srv/backups/radar-$(date +%F).db'"`（在线热备，不锁库）
2. `gzip` 压缩，本地保留最近 14 份，自动清理更旧的
3. 可选：rclone 同步到 Cloudflare R2 / Backblaze B2（免费额度内，凭证走环境变量）
4. 备份失败 → TG 私聊告警管理员

**恢复流程（演练过才算数）**：
```bash
pm2 stop crypto-zen
cp /srv/backups/radar-YYYY-MM-DD.db.gz /tmp/ && gunzip /tmp/radar-*.db.gz
mv /tmp/radar-YYYY-MM-DD.db /srv/crypto-zen/data/radar.db
pm2 start crypto-zen
# 验证：打开 /zh/radar 榜单正常 + 后台日志页最近采集时间正常
```

## 5. 发布流程（与主站一致）

1. 本地：`npx tsc --noEmit` → `npx vitest run` → `npm run lint` → `npm run build`
2. `git push origin main` → GitHub Actions 构建并 rsync 到 VPS → pm2 reload
3. 数据库迁移：应用启动时自动执行幂等迁移（`PRAGMA user_version`），无需手工 SQL
4. 发布后验证清单：首页 200、`/en/radar` 200、健康端点返回最近采集时间 < 20 分钟

## 6. 监控与告警

| 信号 | 方式 |
|---|---|
| 采集失败 ×3 | TG 私聊管理员（自动） |
| 简报未推送 | 08:45 检查任务缺失 → TG 告警 |
| 站点宕机 | UptimeRobot 免费档监控 `https://cryptozen.fun/api/radar/health` |
| 磁盘 > 80% | 每日 cron 检查 → TG 告警 |
| 日志 | `/var/log/radar-*.log` + `ingest_log` 表（后台可视化） |

## 7. 性能护栏（2GB 内存）

- pm2 实例上限沿用主站配置（`max_memory_restart 768M`），Radar 不新增常驻进程。
- SQLite `mmap_size=256MB`、`cache_size=-20000`（约 20MB 页缓存）；页面 ISR 避免每请求查库。
- 快照清理任务每日执行，防止磁盘膨胀（保留策略见 DATABASE.md §2）。

## 8. 故障速查（创始人版）

| 现象 | 先看 | 常见处置 |
|---|---|---|
| 榜单数据时间很旧 | 后台 Radar 日志页红灯 | 大概率数据源限流/故障，等 15 分钟自动恢复；连续 1 小时 → 联系开发者 |
| 没收到早报 | TG 频道 | 看后台 push_log；手动在后台点「重新推送」 |
| 页面 500 | 只某一个页面 | 大概率某个叙事数据异常，后台先隐藏该叙事 |
| 全部 500 | pm2 状态 | `pm2 restart crypto-zen`；仍不行 → 按 §4 恢复备份并联系开发者 |
