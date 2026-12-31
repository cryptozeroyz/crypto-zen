import { z } from "zod";
import { createHash } from "node:crypto";
import { readTextFile, readTextFileCached, saveTextFile } from "@/lib/storage";

export const PROJECT_STATUSES = ["live", "beta", "building", "archived"] as const;
export const ProjectSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/),
  name: z.string().min(1).max(100),
  tagline: z.string().min(1).max(180),
  taglineEn: z.string().min(1).max(220),
  summary: z.string().min(1).max(1200),
  summaryEn: z.string().min(1).max(1400),
  problem: z.string().min(1).max(500),
  problemEn: z.string().min(1).max(600),
  features: z.array(z.string().min(1).max(160)).max(8),
  featuresEn: z.array(z.string().min(1).max(200)).max(8),
  status: z.enum(PROJECT_STATUSES),
  url: z.string().max(300).refine((value) => value === "" || /^\/|^https:\/\//.test(value), "项目地址需为站内路径或 HTTPS URL"),
  history: z.array(z.object({
    at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    title: z.string().min(1).max(160),
    titleEn: z.string().min(1).max(180),
    detail: z.string().max(500),
    detailEn: z.string().max(600),
  })).max(12),
  order: z.number().int().nonnegative(),
  published: z.boolean(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const RESOURCE_LICENSES = ["free", "contact"] as const;
export const RESOURCE_DELIVERIES = ["download", "copy", "external", "contact"] as const;
export const ResourceSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(140),
  titleEn: z.string().max(180).optional(),
  url: z.string().max(400).refine((value) => value === "" || /^\/|^https:\/\//.test(value), "资源地址需为站内路径或 HTTPS URL"),
  type: z.enum(["book", "goods", "tool", "file"]),
  category: z.enum(["template", "research", "checklist", "seo-geo", "general"]),
  author: z.string().max(100).optional(),
  comment: z.string().max(600),
  commentEn: z.string().max(700).optional(),
  tags: z.array(z.string().max(40)).max(12),
  copyText: z.string().max(20000).optional(),
  fileUrl: z.string().max(300).optional(),
  cover: z.string().max(300).optional(),
  addedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  license: z.enum(RESOURCE_LICENSES),
  delivery: z.enum(RESOURCE_DELIVERIES),
  accessNote: z.string().max(240).optional(),
  accessNoteEn: z.string().max(280).optional(),
  order: z.number().int().nonnegative(),
  published: z.boolean(),
});
export type Resource = z.infer<typeof ResourceSchema>;

const PROJECTS_PATH = "content/projects.json";
const RESOURCES_PATH = "content/resources.json";
const LEGACY_LINKS_PATH = "content/links.json";

const PROJECT_SEED: Project[] = [
  {
    slug: "cryptozen",
    name: "CryptoZen",
    tagline: "公开判断、披露与复盘的个人加密研究平台",
    taglineEn: "A personal crypto research hub with open theses, disclosures and post-mortems",
    summary: "把研究对象、原始依据、证伪条件、持仓披露和后续结果放在同一条时间线上，避免用结果改写当时。",
    summaryEn: "Original theses, invalidation, disclosures and outcomes share one timeline, so results never rewrite the original view.",
    problem: "解决个人研究难以持续核验、立场变化缺少上下文、历史持仓容易被误读为实时状态的问题。",
    problemEn: "Makes personal research verifiable while preserving the context of changing views and time-bounded disclosures.",
    features: ["投研日志与代币档案", "叙事雷达与公开评分方法", "双语研究文章与 RSS", "商业合作与运营资源"],
    featuresEn: ["Research journal and token files", "Narrative radar with public methodology", "Bilingual essays and RSS", "Commercial services and resources"],
    status: "live",
    url: "/zh",
    history: [{ at: "2026-12-17", title: "CryptoZen 3.0 发布", titleEn: "CryptoZen 3.0 launched", detail: "统一 Swiss Editorial 视觉系统，同时保留研究、雷达、后台与导入功能。", detailEn: "Unified the editorial design system while preserving research, radar, admin and import workflows." }],
    order: 0,
    published: true,
  },
  {
    slug: "peek-geo-lab",
    name: "PEEK GEO LAB",
    tagline: "检查品牌如何被 AI 搜索描述与引用",
    taglineEn: "Inspect how AI search describes and cites brands",
    summary: "围绕 AI 回答中的品牌遗漏、错误归因与引用来源，提供可复核的搜索可见度研究和工具。",
    summaryEn: "Verifiable research and tools for brand omissions, misattribution and citations in AI-generated answers.",
    problem: "帮助团队知道 AI 是否提到品牌、如何描述品牌、引用了哪些资料，以及后续该修正哪些内容。",
    problemEn: "Shows whether AI mentions a brand, how it is described and cited, and which content should be corrected next.",
    features: ["AI 回答与引用核对", "品牌实体与内容诊断", "GEO 可见度报告", "合作线索接收接口"],
    featuresEn: ["AI answer and citation checks", "Entity and content diagnostics", "GEO visibility reports", "CRM inquiry endpoint"],
    status: "live",
    url: "https://peekgeolab.com/",
    history: [{ at: "2026-12-17", title: "GEO 服务与 CRM 联动准备", titleEn: "GEO services and CRM integration", detail: "将商务咨询与公开研究分开，使用最小化线索字段和服务端鉴权同步。", detailEn: "Separated commercial inquiries from research, with minimal fields and authenticated server-side sync." }],
    order: 1,
    published: true,
  },
  {
    slug: "memeradar",
    name: "MemeRadar",
    tagline: "公开样本与评分方法的叙事雷达",
    taglineEn: "Narrative intelligence with public samples and methodology",
    summary: "每 15 分钟汇总公开市场数据，比较同一时点各叙事热度，并展示关联代币、生命周期与数据覆盖。",
    summaryEn: "Compares narrative heat every 15 minutes with linked tokens, lifecycle stages and explicit data coverage.",
    problem: "让叙事热度不再只是无法解释的黑盒分数，读者可以检查样本、公式、时间和局限。",
    problemEn: "Turns opaque heat scores into an auditable ledger of samples, formula, timestamps and limitations.",
    features: ["27 个叙事持续跟踪", "热度、轮动与社交矩阵", "叙事详情与代币样本", "公开评分公式与每日简报"],
    featuresEn: ["27 narratives tracked", "Heat, rotation and social matrices", "Narrative details and token samples", "Public formula and daily briefs"],
    status: "live",
    url: "/zh/radar",
    history: [{ at: "2026-12-17", title: "公开口径与样本说明完善", titleEn: "Methodology and samples clarified", detail: "明确相对热度、分差、数据覆盖与 AI 快照时间，避免把分数解释为收益预测。", detailEn: "Clarified relative heat, deltas, coverage and AI snapshot times so scores are not mistaken for return predictions." }],
    order: 2,
    published: true,
  },
  {
    slug: "xiaoman-letters",
    name: "小满信笺",
    tagline: "独立内容产品，发布信息整理中",
    taglineEn: "An independent content project currently being documented",
    summary: "项目介绍、功能边界与发布地址正在整理，暂不把未发布的能力写成已上线功能。",
    summaryEn: "Its scope, features and release URL are being documented; unreleased capabilities are not presented as live.",
    problem: "为后续独立内容产品保留真实、可核验的项目档案。",
    problemEn: "Keeps an honest, verifiable record for a future independent content product.",
    features: ["项目资料整理", "发布边界核对"],
    featuresEn: ["Project documentation", "Release scope verification"],
    status: "building",
    url: "",
    history: [{ at: "2026-12-17", title: "项目档案建立", titleEn: "Project record created", detail: "待站主补充正式介绍、开发历程和访问地址。", detailEn: "Awaiting the official introduction, development history and release URL." }],
    order: 3,
    published: true,
  },
  {
    slug: "future-independent-project",
    name: "未来独立开发项目",
    tagline: "下一个公开问题，下一次独立构建",
    taglineEn: "The next open problem and the next independent build",
    summary: "用于记录未来项目的真实问题、功能边界、发布状态与开发历程，不提前包装未验证成果。",
    summaryEn: "A record for future problems, feature boundaries, release states and development history without inflated claims.",
    problem: "让新项目从第一天起就保留公开、可验证的开发记录。",
    problemEn: "Keeps new projects open and verifiable from day one.",
    features: ["问题定义", "项目状态与历程", "公开访问地址"],
    featuresEn: ["Problem definition", "Status and history", "Public project URL"],
    status: "building",
    url: "",
    history: [],
    order: 4,
    published: true,
  },
];

const RESOURCE_SEED: Resource[] = [
  {
    id: "web3-research-framework",
    title: "Web3 项目研究框架",
    titleEn: "Web3 Project Research Framework",
    url: "",
    type: "file",
    category: "research",
    comment: "从项目机制、证据、反例、链上数据、竞争格局和利益关系六个维度组织研究。",
    commentEn: "A six-part framework covering mechanism, evidence, counterexamples, on-chain data, competition and conflicts.",
    tags: ["项目研究", "DYOR"],
    copyText: "# Web3 项目研究框架\n\n1. 项目解决的问题\n2. 核心机制与关键参与者\n3. 可核验的技术证据\n4. 链上数据与样本时间\n5. 反例和替代解释\n6. 竞争项目对照\n7. 风险、证伪条件与利益关系\n8. 待验证问题清单",
    addedAt: "2026-12-17",
    license: "free",
    delivery: "copy",
    accessNote: "免费复制使用，可注明来源为 CryptoZen。",
    accessNoteEn: "Free to copy. Attribution to CryptoZen is appreciated.",
    order: 0,
    published: true,
  },
  {
    id: "product-launch-checklist",
    title: "产品上线检查清单",
    titleEn: "Product Launch Checklist",
    url: "",
    type: "file",
    category: "checklist",
    comment: "覆盖内容、数据、权限、SEO、监控、回滚与上线后复盘。",
    commentEn: "Covers content, data, permissions, SEO, monitoring, rollback and post-launch review.",
    tags: ["上线", "SOP"],
    copyText: "# 产品上线检查清单\n\n[ ] 核心流程在真实设备走通\n[ ] 空数据、失败与回退状态可用\n[ ] 权限与环境变量复核\n[ ] Canonical、hreflang、OG、sitemap 可访问\n[ ] 错误日志与告警可用\n[ ] 保留上一版本和回滚路径\n[ ] 上线后 24 小时复查并记录问题",
    addedAt: "2026-12-17",
    license: "free",
    delivery: "copy",
    accessNote: "免费复制，按项目实际情况删改。",
    accessNoteEn: "Free to copy and adapt to your release process.",
    order: 1,
    published: true,
  },
  {
    id: "prd-template",
    title: "轻量 PRD 模板",
    titleEn: "Lightweight PRD Template",
    url: "",
    type: "file",
    category: "template",
    comment: "用于把需求从一句想法整理为可评审、可开发、可验收的文档。",
    commentEn: "Turn an idea into a reviewable, buildable and testable product document.",
    tags: ["PRD", "产品设计"],
    copyText: "# 轻量 PRD\n\n## 背景与问题\n## 目标用户与核心场景\n## 非目标与边界\n## 用户流程\n## 功能与信息契约\n## 空态、错误与权限\n## 埋点与验收标准\n## 发布、回滚与复盘",
    addedAt: "2026-12-17",
    license: "free",
    delivery: "copy",
    accessNote: "免费使用，不要求付费或授权码。",
    accessNoteEn: "Free to use. No payment or license key required.",
    order: 2,
    published: true,
  },
  {
    id: "event-planning-template",
    title: "活动策划模板",
    titleEn: "Event Planning Template",
    url: "",
    type: "file",
    category: "template",
    comment: "包括目标、受众、主题、渠道、节奏、物料、负责人、风险与复盘指标。",
    commentEn: "Includes goals, audience, theme, channels, schedule, assets, owners, risks and review metrics.",
    tags: ["活动", "运营"],
    copyText: "# 活动策划\n\n## 目标与衡量方式\n## 目标受众\n## 活动主题与核心信息\n## 时间与渠道节奏\n## 物料与负责人\n## 风险与备选方案\n## 数据记录与复盘",
    addedAt: "2026-12-17",
    license: "free",
    delivery: "copy",
    accessNote: "免费复制使用。",
    accessNoteEn: "Free to copy and adapt.",
    order: 3,
    published: true,
  },
  {
    id: "seo-geo-resource-kit",
    title: "SEO / GEO 工具资源包",
    titleEn: "SEO / GEO Resource Kit",
    url: "",
    type: "file",
    category: "seo-geo",
    comment: "包含站点身份、结构化数据、AI 回答采样、引用核对与内容更新记录字段。",
    commentEn: "Fields for site identity, structured data, AI answer sampling, citation checks and content updates.",
    tags: ["SEO", "GEO", "AI 搜索"],
    copyText: "# SEO / GEO 检查字段\n\n- 品牌与作者身份是否一致\n- Canonical / hreflang / sitemap / OG 是否可访问\n- Person / WebSite / Article JSON-LD 是否匹配页面\n- 目标问题下 AI 是否提及品牌\n- 描述是否准确，引用是否指向正确来源\n- 记录问题、回答、引用、采样时间与后续修改",
    addedAt: "2026-12-17",
    license: "free",
    delivery: "copy",
    accessNote: "免费复制，适合建立周期性检查表。",
    accessNoteEn: "Free to copy for recurring SEO and GEO reviews.",
    order: 4,
    published: true,
  },
];

function normalizeProject(value: unknown, index = 0): Project {
  const parsed = ProjectSchema.parse(value);
  return { ...parsed, order: parsed.order ?? index, published: parsed.published ?? true };
}

function legacyResourceId(url: string | undefined, index: number): string {
  return `legacy-${createHash("sha1").update(url ?? `resource-${index + 1}`).digest("hex").slice(0, 16)}`;
}

function normalizeResource(value: unknown, index = 0): Resource {
  const input = value as Partial<Resource> & { type?: string };
  const legacyType = input.type === "book" || input.type === "goods" || input.type === "tool" || input.type === "file" ? input.type : "tool";
  const category = input.category ?? (legacyType === "file" ? "template" : "general");
  const delivery = input.delivery ?? (input.fileUrl ? "download" : input.copyText ? "copy" : input.url ? "external" : "contact");
  return ResourceSchema.parse({
    ...input,
    id: input.id ?? legacyResourceId(input.url, index),
    type: legacyType,
    category,
    delivery,
    license: input.license ?? "free",
    order: input.order ?? index,
    published: input.published ?? true,
  });
}

async function readProjects(): Promise<Project[]> {
  const raw = await readTextFileCached(PROJECTS_PATH);
  if (!raw) return PROJECT_SEED;
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return PROJECT_SEED;
    return data.map((item, index) => normalizeProject(item, index)).sort((a, b) => a.order - b.order);
  } catch {
    return PROJECT_SEED;
  }
}

async function writeProjects(projects: Project[]): Promise<void> {
  const normalized = projects.map((project, index) => normalizeProject(project, index));
  await saveTextFile(PROJECTS_PATH, JSON.stringify(normalized, null, 2));
}

export async function getProjects(options: { includeUnpublished?: boolean } = {}): Promise<Project[]> {
  const projects = await readProjects();
  return options.includeUnpublished ? projects : projects.filter((project) => project.published);
}

export async function saveProject(project: Project): Promise<void> {
  const projects = await readProjects();
  const index = projects.findIndex((item) => item.slug === project.slug);
  const next = index >= 0 ? projects.map((item, i) => i === index ? project : item) : [...projects, project];
  await writeProjects(next);
}

export async function deleteProject(slug: string): Promise<void> {
  const projects = await readProjects();
  await writeProjects(projects.filter((project) => project.slug !== slug).map((project, index) => ({ ...project, order: index })));
}

function parseArray(raw: string | null): unknown[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getResources(options: { includeUnpublished?: boolean } = {}): Promise<Resource[]> {
  const [currentRaw, legacyRaw] = await Promise.all([
    readTextFileCached(RESOURCES_PATH),
    readTextFileCached(LEGACY_LINKS_PATH),
  ]);
  const current = parseArray(currentRaw);
  const legacy = parseArray(legacyRaw);
  const resources = [...legacy, ...current].map((item, index) => normalizeResource(item, index));
  const unique = new Map<string, Resource>();
  for (const item of resources) unique.set(item.id, item);
  if (currentRaw === null) {
    const seedIds = new Set(resources.map((item) => item.id));
    for (const item of RESOURCE_SEED) if (!seedIds.has(item.id)) unique.set(item.id, item);
  }
  const sorted = [...unique.values()].sort((a, b) => a.order - b.order);
  return options.includeUnpublished ? sorted : sorted.filter((item) => item.published);
}

export async function saveResource(resource: Resource): Promise<void> {
  const normalized = normalizeResource(resource);
  const resources = await getResources({ includeUnpublished: true });
  const next = resources.some((item) => item.id === normalized.id)
    ? resources.map((item) => item.id === normalized.id ? normalized : item)
    : [...resources, normalized];
  await saveTextFile(RESOURCES_PATH, JSON.stringify(next.map((item, index) => ({ ...item, order: index })), null, 2));
}

export async function deleteResource(id: string): Promise<void> {
  const resources = await getResources({ includeUnpublished: true });
  const next = resources.filter((item) => item.id !== id).map((item, index) => ({ ...item, order: index }));
  await saveTextFile(RESOURCES_PATH, JSON.stringify(next, null, 2));
  const legacyRaw = await readTextFileCached(LEGACY_LINKS_PATH);
  if (legacyRaw) {
    const legacy = JSON.parse(legacyRaw) as Array<Partial<Resource>>;
    await saveTextFile(LEGACY_LINKS_PATH, JSON.stringify(legacy.filter((item, index) => (item.id ?? legacyResourceId(item.url, index)) !== id), null, 2));
  }
}
