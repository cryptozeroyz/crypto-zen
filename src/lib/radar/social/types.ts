/**
 * social/types.ts —— 社交数据源统一适配器接口（V0.3 · SOCIAL_IMPLEMENTATION_PLAN ADR）
 * 所有源实现同一接口；采集产物 RawMention 经统一管线 sanitize → match → dedup → store。
 */

export interface RawMention {
  /** 社区外部标识：群 chat_id / sub 名 / feed url / repo 全名 / 平台名（全局源用 platform 自身） */
  communityExternalId: string;
  /** 消息/条目唯一 id（去重键）；无 id 的源用 `${publishedAt}:${hash(text)}` 生成 */
  externalId: string;
  /** 作者原始标识（仅用于脱敏哈希，绝不入库/入日志） */
  authorRaw: string | null;
  /** 参与匹配的文本（标题/正文截断） */
  text: string;
  /** unix 秒 */
  publishedAt: number;
}

export interface CollectContext {
  /** 该源的白名单社区 external_id 列表（空数组=源级全局，如 HN 搜索） */
  communities: string[];
  /** 全部叙事匹配规则（适配器可用来做查询词；命中判定仍在统一管线） */
  rules: Array<{ narrativeId: number; keywords: string[]; aliases: string[]; tokenAddresses: string[]; projects: string[] }>;
  now: number;
}

export interface SocialSourceAdapter {
  platform: string;
  /** env + DB 双开关之外的源内自检（如缺少凭证返回 false 安静跳过） */
  ready(): boolean;
  collect(ctx: CollectContext): Promise<RawMention[]>;
}
