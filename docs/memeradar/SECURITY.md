# MemeRadar — 安全规范

> 版本 v0.1 · 2026-12-02 · 状态：待创始人确认
> 每条规范对应创始人提出的安全要求，标注落实位置与验证方式。安全是每阶段验收的固定检查项。

## 1. 密钥与凭证管理

| 规则 | 落实 | 验证 |
|---|---|---|
| API Key 仅存服务端环境变量 | 新增变量：`RADAR_CRON_SECRET`、`TG_BOT_TOKEN`（主站已有则复用）、`TG_CHANNEL_ID`、`DEEPTIME_API_KEY`（AI 网关）。全部写在 VPS 的 `.env.production`（`chmod 600`，属 root），不进仓库 | `git ls-files | grep -i env` 为空；启动时校验缺失即拒绝启动 cron 路由 |
| 禁止密钥进 GitHub | `.gitignore` 已覆盖 `.env*`、`data/*.db`；CI 使用 GitHub Secrets | 提交前 `git diff --cached` 人工检查；仓库开启 GitHub secret scanning（免费） |
| 前端零密钥 | 所有密钥只在 `src/lib/radar/*`（服务端模块）引用；公开 API 响应不含内部字段 | 构建产物 `grep -r "SECRET\|API_KEY" .next/static` 应为空（列入发布检查单） |

## 2. 不触碰用户资产与隐私

- 不开发智能合约、不托管资产、不请求钱包连接、不读取助记词/私钥/浏览器钱包 —— 代码层面**不引入任何 web3 钱包库**（wagmi/ethers 等一律不装）。
- 用户数据最小化：仅保存 Telegram ID、用户名、关注关系；不收集邮箱、IP 日志以外的信息；提供 `/radar/watchlist` 内一键删除全部个人数据。
- 不读取与业务无关的本地文件；采集仅访问 DATA_SOURCES.md 列明的公开端点，不抓取需登录的内容。

## 3. 依赖与供应链

- 新增依赖白名单制：MVP 仅 `better-sqlite3`。任何新增依赖需：查 npm 周下载量与维护状态 → 审查 `postinstall` 等安装脚本 → 锁定版本写入 lockfile。
- 每次发版前 `npm audit --omit=dev`，高危漏洞必须处理或记录豁免理由。
- 不使用来路不明的「一键脚本」；VPS 上所有操作走文档化命令（DEPLOYMENT.md）。

## 4. 认证与访问控制

| 入口 | 机制 |
|---|---|
| 管理后台 | 复用主站现有密码登录 + 签名会话 Cookie（HttpOnly, Secure, SameSite=Lax）；登录接口限流（5 次/分钟/IP）；Radar 后台路由挂同一鉴权中间件 |
| Cron 路由 | `Authorization: Bearer $RADAR_CRON_SECRET`（32+ 字节随机串），仅允许 localhost 来源（校验 `x-forwarded-for` 缺失或为 127.0.0.1），公网直接访问返回 404 |
| Telegram 登录 | 服务端校验 Login Widget 的 HMAC-SHA256 签名（用 bot token 派生密钥）+ `auth_date` 时效（≤ 1 天），防伪造与重放 |
| Telegram Webhook | 若启用 webhook：校验 `X-Telegram-Bot-Api-Secret-Token` 头 |
| 公开 API | 内存令牌桶限流：60 次/分钟/IP；写操作（关注/取关）要求会话 + 20 次/分钟 |

## 5. 外部数据验证与清洗

- 所有第三方响应过 Zod schema：类型、数值范围（价格 ≥ 0、百分比截断 ±10⁶）、字符串长度上限（name ≤ 100 字符）。
- 图片 URL 仅允许白名单域（`cdn.dexscreener.com` 等），经主站现有图片代理输出，防 XSS/追踪像素。
- AI 输出**永不**以 HTML 渲染：Markdown 白名单渲染（无原始 HTML 注入），杜绝 prompt injection 带出的脚本。
- 代币 symbol/name 中的控制字符、RTL 覆盖符（U+202E 等）入库前剥离（防界面欺骗）。

## 6. AI 内容安全与可信度

- 每篇 AI 内容存 `facts_json`（生成依据的数据快照）+ 模型名 + 数据截止时间，页面三要素齐全（来源、更新时间、AI 标识）。
- 简报模板限定只陈述 facts 中的数字，prompt 明确「禁止给出买卖建议」；输出后正则扫描 `$[A-Z]+ (buy|sell)` 类荐股语句，命中则转人工。
- 模拟数据：`is_simulated=1` 记录在所有用户查询中被强制过滤；演示模式页面有全局横幅。

## 7. 数据库与备份安全

- SQLite 文件在 `data/`（git 外、Web 根外）；WAL 模式 + 单写者；每日 `.backup` 热备 → gzip → 本地保留 14 份 + 可选同步到对象存储（rclone，凭证同样环境变量化）。
- 恢复流程文档化并**在上线验收时实际演练一次**（见 DEVELOPMENT_PLAN 阶段 6）。
- 数据库不存任何密钥、私钥、邮箱。

## 8. 日志与监控

- 日志脱敏：禁止打印 env、完整 TG chat_id（打码后 4 位）、请求体中的 Cookie。
- `ingest_log` / `push_log` 全量留痕；cron 连续失败 3 次 → TG 私聊告警管理员。
- 健康检查端点 `/api/radar/health`（返回最近一次成功采集时间），供 uptime 监控。

## 9. 安全事件响应（一人版）

1. 发现泄露（如密钥误提交）：立即在供应商后台吊销/轮换 → `git filter-repo` 清史 → 强制推送 → 复盘记录。
2. 发现异常数据（数据源被污染）：后台一键隐藏受影响叙事 → 排查 ingest_log → 修复后重新计算。
3. VPS 疑似入侵：pm2 stop → 改密码/密钥 → 从备份恢复 → 检查 crontab 与新增用户。
