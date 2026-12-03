# MemeRadar V0.3 — 社交模块安全规范

> 在 SECURITY.md（V0.2）基础上追加；既有条款全部继承。核心假设：**一切外部内容都是敌意输入**。

## 1. 不可信输入处理

| 输入 | 处理 |
|---|---|
| 消息文本/标题 | `sanitizeText`（剥离控制字符/RTL/零宽，限长）后才可入库；前端一律纯文本渲染（React 转义 + 无 dangerouslySetInnerHTML） |
| 作者标识 | 入库前即哈希化，明文不出采集函数作用域 |
| URL（消息内链接） | 不抓取、不预览、不跟随——只作为文本参与关键词匹配 |
| RSS/feed 内容 | XML 解析禁用外部实体（防 XXE）；只提取 title/link/pubDate 三个字段 |
| GitHub/HN/Bluesky JSON | Zod schema 逐条校验，与行情数据同一套纪律 |

## 2. 提示词注入防线

- **默认零外发**：社交原文不进入任何 LLM 提示词（COMPLIANCE §6 硬编码）。
- 唯一例外通道（Emerging 词条命名，且默认关闭）也有三重闸门：仅聚合词条字符串、先过 `sanitizeText` + 长度 ≤40、prompt 沿用 V0.2 的 `<<<>>>` 定界 + untrusted 指令。
- LLM 依旧零工具权限：无函数调用、无文件/命令能力（架构保证，V0.2 已审计）。

## 3. SSRF 防护（RSS 是新攻击面）

- RSS 源**仅管理员后台添加**，添加时校验：http(s) 协议、域名非内网/保留段（拒绝 127.0.0.0/8、10.0.0.0/8、172.16.0.0/12、192.168.0.0/16、169.254.0.0/16、::1、localhost）、DNS 解析后二次校验 IP。
- 抓取固定超时 10s、响应体 ≤2MB、重定向 ≤3 次且每次重定向重新校验目标。
- 其余源全部走固定域名白名单（api.github.com / hacker-news.firebaseio.com / hn.algolia.com / public.api.bsky.app / api.telegram.org），无用户可控 URL。

## 4. Webhook 安全（Telegram）

- 路径含 32 字节随机段：`/api/radar/social/tg/<WEBHOOK_SECRET_PATH>`；
- 校验 `X-Telegram-Bot-Api-Secret-Token` 头（与 env 常量时间比较）；
- 双保险之外仍按「内容不可信」处理消息体（Zod 校验 update 结构）；
- 非白名单 chat_id 的消息直接丢弃并计数（不回应、不报错给发送者）。

## 5. 权限与隔离

- 采集代码运行在现有 `crypto` 用户（非 root）的 Next 进程内，无新增系统权限；不新增常驻进程。
- 禁止访问：钱包/私钥/浏览器凭据/`~/.ssh`/无关文件——采集模块只允许读 `process.env` 与 radar.db。
- 禁止执行消息中的任何代码/命令：管线中不存在 eval/child_process/动态 require。
- 依赖纪律：V0.3 计划**零新增运行时依赖**（TG 用原生 Bot API webhook，RSS 用 ~80 行轻量解析器，Bluesky/HN/GitHub 都是 fetch JSON）；若确需引入，走 SECURITY.md 的白名单审查流程。

## 6. 密钥

- 新增：`GITHUB_TOKEN_SOCIAL`（只读 PAT）、`BSKY_HANDLE` + `BSKY_APP_PASSWORD`、`SOCIAL_WEBHOOK_SECRET`、`SOCIAL_AUTHOR_SALT_SEED`——全部服务端 env，`.env.example` 加占位，永不进 git/前端/日志。
- 日志脱敏：不打印消息原文、不打印完整 chat_id（尾 4 位）。

## 7. 开关与熔断

三层紧急停用（全局/源级/社区级，见 COMPLIANCE §5）+ 每源独立失败计数（连续 3 次失败 TG 告警，复用 trackFailure）。
社交管线整体包在独立 cron 路由，**崩溃不影响市场数据管线**（进程内隔离 + 独立 try/catch + 独立 ingest_log 源名前缀 `social-*`）。

## 8. 上线前安全检查单（每阶段验收必过）

- [ ] `grep -r "dangerouslySetInnerHTML" src/components/radar src/app/*/radar` 无新增命中
- [ ] 前端产物无新增 env 泄漏（构建产物 grep SECRET/TOKEN/PASSWORD）
- [ ] RSS 内网地址拒绝测试通过（单测）
- [ ] TG webhook 错误 secret 返回 404（单测 + 线上 curl）
- [ ] 非白名单 chat 消息被丢弃（单测）
- [ ] 三层停用开关逐一实测生效
