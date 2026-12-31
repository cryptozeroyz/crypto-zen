import type { Locale } from "@/lib/i18n";
import type { InquiryInput } from "@/lib/inquiry-store";

export interface ServiceDefinition {
  id: InquiryInput["service"];
  title: string;
  titleEn: string;
  summary: string;
  summaryEn: string;
  delivery: string[];
  deliveryEn: string[];
  audience: string;
  audienceEn: string;
  mode: string;
  modeEn: string;
}

export const SERVICES: ServiceDefinition[] = [
  {
    id: "operations",
    title: "Web3 产品运营咨询",
    titleEn: "Web3 Product Operations",
    summary: "把目标用户、核心场景、内容节奏和数据反馈整理为可以执行的运营方案。",
    summaryEn: "Turn users, core scenarios, content cadence and feedback into an executable operating plan.",
    delivery: ["现状诊断与优先级", "用户与渠道策略", "30/60/90 天运营路线图", "一次复盘会议"],
    deliveryEn: ["Current-state diagnosis", "User and channel strategy", "30/60/90-day roadmap", "One review session"],
    audience: "早期 Web3 产品、需要建立运营节奏的小团队。",
    audienceEn: "Early-stage Web3 products and small teams building an operating cadence.",
    mode: "一次性诊断或按月顾问，先进行 30 分钟需求沟通。",
    modeEn: "One-off diagnostic or monthly advisory, starting with a 30-minute scoping call.",
  },
  {
    id: "research",
    title: "项目及竞品研究",
    titleEn: "Project & Competitor Research",
    summary: "用公开证据拆解项目机制、竞品差异、传播路径和待验证风险，不提供买卖建议。",
    summaryEn: "Evidence-led analysis of mechanisms, competitive differences, distribution and open risks, without trading advice.",
    delivery: ["项目研究简报", "竞品对照表", "公开证据与来源清单", "风险与待验证问题清单"],
    deliveryEn: ["Research brief", "Competitor comparison", "Evidence and source list", "Risks and open questions"],
    audience: "产品团队、创始人、市场与研究人员，需要独立第三方视角时。",
    audienceEn: "Founders, product, marketing and research teams seeking an independent outside view.",
    mode: "按项目范围报价，明确研究对象、时间和交付格式。",
    modeEn: "Scoped per project, with objects, timeline and deliverables agreed up front.",
  },
  {
    id: "geo",
    title: "Web3 GEO 品牌可见度服务",
    titleEn: "Web3 GEO Brand Visibility",
    summary: "检查 AI 是否提及品牌、如何描述品牌、引用了哪些资料，并把问题转化为内容修正项。",
    summaryEn: "Inspect how AI mentions, describes and cites your brand, then turn gaps into concrete content fixes.",
    delivery: ["品牌问题采样与引用核对", "实体与内容诊断", "SEO/GEO 修正建议", "一次复测与对照报告"],
    deliveryEn: ["Question and citation sampling", "Entity and content diagnosis", "SEO/GEO recommendations", "Follow-up comparison report"],
    audience: "需要被 AI 正确理解和引用的 Web3 品牌、工具和研究团队。",
    audienceEn: "Web3 brands, tools and research teams that need accurate AI representation and citations.",
    mode: "一次性 GEO 审核或周期性监测，接入 PEEK GEO LAB 完成。",
    modeEn: "One-off GEO audit or recurring monitoring delivered through PEEK GEO LAB.",
  },
  {
    id: "website",
    title: "官网及文档中心建设",
    titleEn: "Website & Documentation Hub",
    summary: "把产品信息、研究内容、文档结构和搜索可见度整理为清晰、可维护的网站。",
    summaryEn: "A maintainable site for product information, research, documentation and search visibility.",
    delivery: ["信息架构与内容模型", "响应式双语网站", "SEO/GEO 基础配置", "部署与维护说明"],
    deliveryEn: ["Information architecture", "Responsive bilingual website", "SEO/GEO foundations", "Deployment and maintenance guide"],
    audience: "需要独立官网、研究档案或文档中心的独立开发者和小团队。",
    audienceEn: "Independent builders and small teams needing a website, research archive or documentation hub.",
    mode: "按页面与功能范围评估，先做内容与功能清单。",
    modeEn: "Scoped by pages and functionality, starting with a content and feature inventory.",
  },
  {
    id: "dashboard",
    title: "定制公开数据看板",
    titleEn: "Custom Public Data Dashboards",
    summary: "把分散数据整理成有来源、有更新时间、有方法说明的公开看板。",
    summaryEn: "Turn scattered data into a public dashboard with sources, timestamps and explicit methodology.",
    delivery: ["指标与样本定义", "数据源与更新流程", "看板与异常状态设计", "方法说明和运维文档"],
    deliveryEn: ["Metric and sample definitions", "Source and update pipeline", "Dashboard and failure states", "Methodology and operations docs"],
    audience: "需要公开研究数据、项目指标或运营监测的团队。",
    audienceEn: "Teams publishing research data, project metrics or operating monitors.",
    mode: "按数据源和指标复杂度评估，先验证公开数据授权与可持续性。",
    modeEn: "Scoped by sources and complexity, starting with data licensing and sustainability checks.",
  },
  {
    id: "sop",
    title: "产品运营 SOP 设计",
    titleEn: "Product Operations SOP Design",
    summary: "把重复工作整理为可交接、可检查、可复盘的流程和模板。",
    summaryEn: "Turn recurring work into handover-ready, checkable and reviewable processes and templates.",
    delivery: ["现状流程梳理", "角色与责任分工", "SOP 与检查清单", "复盘指标与模板"],
    deliveryEn: ["Workflow review", "Roles and responsibilities", "SOPs and checklists", "Review metrics and templates"],
    audience: "需要把个人经验变成团队协作流程的产品和运营团队。",
    audienceEn: "Product and operations teams turning individual experience into repeatable team processes.",
    mode: "一次工作坊加一套定制模板，按实际业务流程设计。",
    modeEn: "One workshop and a tailored template pack based on your actual workflow.",
  },
];
