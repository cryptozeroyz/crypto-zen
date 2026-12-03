# MemeRadar V0.3 — Social Attention Score 算法规范

> 算法版本：**social-v0.1**（每次快照写入 factors_json.algo，与 Heat Score 的 v1.0 完全独立）。
> 原则：确定性、可复现、平台独立标准化、缺失即 N/A、样本不足即 Collecting。

## 1. 输入（每叙事、每平台、滚动窗口）

来自 `social_metrics_hourly` 聚合：

| 原始量 | 定义 |
|---|---|
| mentions_1h / 24h / 7d | 窗口内命中次数（去重后） |
| authors_24h | 窗口内独立作者哈希数 |
| communities_24h | 窗口内有命中的独立社区数 |
| growth | mentions_24h 对比前 24h 的增长率（截断 [-1, +5]） |
| persistence | 近 7 天中有命中的小时数占比（0~1） |

## 2. 平台独立标准化（防单平台绑架）

每个平台**单独**做横截面 min-max 归一（同 Heat 的 norm 语义），再加权合并：

```
platformScore(p) = 0.30×norm_p(growth)
                 + 0.25×norm_p(log10(authors_24h + 1))
                 + 0.20×norm_p(log10(mentions_24h + 1))
                 + 0.15×norm_p(communities_24h / totalCommunities_p)
                 + 0.10×persistence_p
```

- 权重即需求书给定：增长 30 / 独立参与 25 / 有效提及 20 / 跨社区广度 15 / 持续性 10。
- `norm_p` 在同一平台内对该叙事与其他叙事比较——TG 的量级永远压不过 GitHub 的语义，反之亦然。
- **有效提及**：命中且未被异常过滤（§4）的 mention；纯表情/无文本命中的消息不计。

## 3. 合成与覆盖

```
SocialScore = 100 × Σ_p ( w_p × platformScore(p) ) / Σ_p w_p
w_p = 该平台数据覆盖率权重 = min(1, 该平台白名单社区数 / 3) × 源健康度(0|1)
```

- **coverage** 写入 factors_json：各平台 {communities, healthy, share}——前端「数据来源及覆盖率」直接渲染。
- 某平台源故障（连续失败）→ 该平台权重归零（**不是记 0 分**，是从分母剔除），并在 coverage 里标红。

## 4. 异常过滤（进入计数前）

1. **重复消息**：`(platform, community_id, external_id)` 唯一约束幂等去重。
2. **刷屏抑制**：同一 `author_hash` 在同一社区 1 小时内对同一叙事最多计 3 次提及。
3. **爆发截断**：单社区单小时 mentions > P99 基线 ×5 → 截断到基线 ×2 并在 factors 记 `burst_capped: true`（防机器人灌水直接顶爆分数）。
4. **排除词**：命中 excluded keywords 的消息直接丢弃（匹配规则层）。
5. **CA 强信号**：合约地址命中视为高质量提及，在 matched_term 标记 `ca:` 前缀（v0.2 权重暂不加成，先观察）。

## 5. 状态机（宁缺毋假）

| state | 条件 | 前端展示 |
|---|---|---|
| `collecting` | 该叙事社交历史 < 48h，或 7d 总提及 < 20 | 「Collecting Data」灰徽章，不出分数 |
| `n/a` | 无任何已启用平台覆盖该叙事（无匹配规则/源全挂） | 「N/A」+ 覆盖率说明 |
| `ok` | 其余 | 0-100 分 + 全部子指标 |

## 6. 输出物

每 30 分钟（随社交采集轮）每叙事一行 `social_score_snapshots`：

```json
{
  "algo": "social-v0.1",
  "state": "ok",
  "score": 63.5,
  "factors": { "growth": 0.8, "authors": 0.6, "mentions": 0.7, "breadth": 0.4, "persistence": 0.55 },
  "windows": { "mentions_1h": 12, "mentions_24h": 180, "mentions_7d": 940, "momentum_24h": +32.1 },
  "breadth": { "communities": 6, "platforms": 3 },
  "coverage": { "github": {...}, "telegram": {...} },
  "anomaly": { "burst_capped": false, "dup_dropped": 4 }
}
```

## 7. Market × Social 矩阵（前端四象限，复用轮动矩阵形态）

- X 轴 = Social Momentum（24h 社交动量），Y 轴 = Heat Score（市场热度）
- 右上「量价齐升」、左上「钱多话少（潜在早期）」、右下「话多钱少（关注兑现中）」、左下「双冷」
- 两个分数各自独立计算，矩阵只做可视化交叉，**不合成新分数**（避免黑盒）

## 8. Emerging Narrative Candidates（新叙事发现）

1. 未命中任何叙事规则的 mention 按 `matched_term`（未匹配词）与 CA 聚合。
2. 候选条件：近 7 天出现于 **≥2 个独立社区** 且 ≥2 个平台、总提及 ≥30、且不在现有叙事 keywords/aliases 中。
3. 进入 `emerging_candidates`（status=new），**只在后台可见**；管理员一键「转正」（创建叙事 + 自动生成匹配规则）或「拒绝」。
4. TG 来源词条不送 LLM；其他源词条是否用 LLM 生成命名建议 = PRD 决策点 3（默认关）。

## 9. 版本管理

- factors_json 永远带 `algo` 字段；公式/权重任何改动 bump 版本（social-v0.2…）并在方法页 changelog 记录。
- 与 Heat Score 相同的纪律：新算法先在历史数据离线回测对比，通过后才替换线上版本。
