/**
 * calls-text.ts —— Track Record 文案的按语言读取（纯函数）
 *
 * 英文不存在或与中文条数对不上时一律回退中文：宁可显示中文，也不要半截英文或错位列表。
 */

import type { Call, CallUpdate, Outcome } from "@/lib/calls";
import type { Locale } from "@/lib/i18n";

/** 单段文本：英文优先，缺失/空白回退中文 */
export function pickText(zh: string, en: string | undefined, locale: Locale): string {
  return locale === "en" && en && en.trim() ? en : zh;
}

/** 列表：英文条数必须与中文一致才采用（按下标对齐显示） */
export function pickList(zh: string[], en: string[] | undefined, locale: Locale): string[] {
  return locale === "en" && en && en.length === zh.length ? en : zh;
}

export function callNarrative(call: Call, locale: Locale): string {
  return pickText(call.narrative, call.narrativeEn, locale);
}

export function callThesis(call: Call, locale: Locale): string {
  return pickText(call.thesis, call.thesisEn, locale);
}

export function callInvalidation(call: Call, locale: Locale): string {
  return pickText(call.invalidation, call.invalidationEn, locale);
}

export function callSuccessCriteria(call: Call, locale: Locale): string | undefined {
  if (!call.successCriteria) return undefined;
  return pickText(call.successCriteria, call.successCriteriaEn, locale);
}

export function callCatalysts(call: Call, locale: Locale): string[] {
  return pickList(call.catalysts, call.catalystsEn, locale);
}

export function callRisks(call: Call, locale: Locale): string[] {
  return pickList(call.risks, call.risksEn, locale);
}

export function updateContent(update: CallUpdate, locale: Locale): string {
  return pickText(update.content, update.contentEn, locale);
}

export function outcomeLessons(outcome: Outcome, locale: Locale): string {
  return pickText(outcome.lessons, outcome.lessonsEn, locale);
}
