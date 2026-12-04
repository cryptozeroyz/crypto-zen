# CryptoZen — Brand Book v2.0（canonical）

> 2026-12-04 创始人确认方向：**Klein Blue 体系（方案 A）+ 编辑衬线保留（A1）**。
> 本文件是品牌视觉的唯一事实来源；token 由创始人提供，本文档补全深色缺口并立法使用规则。

## 1. 品牌标识

- **Wordmark**：`Crypto`（墨 #111827 / 深色模式 #F8FAFC，Space Grotesk 600）+ `Zen`（克莱因蓝 #002FA7 / 深色 #60A5FA，Space Grotesk 500），字距 -0.03em。
- **站内实现**：文字排版组件（next/font 自托管 Space Grotesk），非图片——保证任意 DPI 清晰与主题切换。
- **头像**（手绘脸）继续作为「作者人格」出现在内容场景（关于页/投研署名），与品牌 wordmark 分工：品牌=机构感，头像=这个人。
- 外发静态 SVG（转曲版）与 favicon「Z 标」在 Phase 06 交付。

## 2. 色彩系统（创始人定稿 + 补全深色）

浅色 = 创始人原文；**深色补全项以 ✚ 标注**（沿用其明度逻辑推导）。

```css
:root {
  --cz-brand-primary: #002FA7;        /* Klein Blue */
  --cz-brand-primary-hover: #002380;
  --cz-brand-primary-soft: #EEF2FF;
  --cz-brand-primary-border: #C7D2FE;

  --cz-bg-canvas: #F7F8FA;
  --cz-bg-surface: #FFFFFF;
  --cz-bg-subtle: #F1F5F9;
  --cz-text-primary: #111827;
  --cz-text-secondary: #64748B;       /* 白底专用 */
  --cz-text-secondary-aa: #475569;    /* 通用（canvas 上 AA） */
  --cz-border-default: #E2E8F0;
  --cz-border-strong: #CBD5E1;

  --cz-market-up: #16A34A;    --cz-market-up-text: #15803D;    --cz-market-up-bg: #F0FDF4;
  --cz-market-down: #DC2626;  --cz-market-down-bg: #FEF2F2;
  --cz-risk-warning: #D97706; --cz-risk-warning-text: #B45309; --cz-risk-warning-bg: #FFFBEB;
}

.dark {
  --cz-brand-primary: #60A5FA;
  --cz-brand-primary-hover: #93C5FD;
  --cz-brand-primary-soft: rgba(96,165,250,0.12);
  --cz-brand-primary-border: rgba(96,165,250,0.35);      /* ✚ */
  --cz-bg-canvas: #0B1120;
  --cz-bg-surface: #111827;
  --cz-bg-subtle: #1E293B;
  --cz-text-primary: #F8FAFC;
  --cz-text-secondary: #94A3B8;
  --cz-text-secondary-aa: #CBD5E1;
  --cz-border-default: #1E293B;
  --cz-border-strong: #334155;                            /* ✚ */
  --cz-market-up: #4ADE80;      --cz-market-up-text: #4ADE80;
  --cz-market-up-bg: rgba(74,222,128,0.10);               /* ✚ */
  --cz-market-down: #F87171;
  --cz-market-down-bg: rgba(248,113,113,0.10);            /* ✚ */
  --cz-risk-warning: #FBBF24;   --cz-risk-warning-text: #FBBF24;
  --cz-risk-warning-bg: rgba(251,191,36,0.10);            /* ✚ */
}
```

**使用立法**：
- 品牌蓝 = 交互与强调（链接/按钮/激活态/焦点环/选中态），**禁止**表达涨跌
- 涨跌红绿 = 金融数据专用，禁止装饰性使用
- 「数据热度」可视化（热力图/轮动矩阵）保留暖橙系作为图表语义色，与品牌色井水不犯河水（图表不是 UI 铬件）
- muted 文字一律走 `--cz-text-secondary-aa`（两种底色都 AA）

## 3. 字体系统

| 角色 | 栈 | 加载 |
|---|---|---|
| Display（wordmark/英文大标） | Space Grotesk → Inter | 自托管 latin 子集（variable） |
| 正文 | Inter → 系统黑体（PingFang/雅黑） | Inter 自托管 latin；CJK 用系统（性能决策：不自托管 Noto Sans SC） |
| 编辑衬线（文章标题/引言） | Noto Serif SC → Songti/Georgia | 自托管 600/700，unicode-range 按需分包，**不预载** |
| 数据 | IBM Plex Mono → 系统 mono | 自托管 latin 400/500/600；全站 `tabular-nums` |

字阶（CJK 行高）：display 40/1.2 · h1 30/1.25 · h2 24/1.3 · h3 18/1.4 · body 15/1.8 · small 13/1.6 · caption 11/1.5。

## 4. 形状与质感

radius 4/6/8/12 四档 · 卡片阴影仅 `0 1px 2px rgba(17,24,39,.04)` · 边框 1px `--cz-border-default`。
**手绘签名退场观察期**：虚线/不对称圆角在蓝色体系下先做保留（Track Record 容器），Phase 04 视觉评审决定去留。

## 5. 兼容性映射（旧 token → 新 token）

`--bg→canvas · --card→surface · --heading/--text→text-primary/secondary-aa · --muted→text-secondary-aa · --line→border-default · accent→brand-primary · accent-deep→brand-primary(hover 用 -hover) · accent-mint(李子标题)→text-primary`

旧变量以别名形式保留一个版本周期，组件渐进迁移，禁止新代码引用旧名。
