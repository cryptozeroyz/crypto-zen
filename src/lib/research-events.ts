import type { Call, CallRecord, CallUpdate } from "@/lib/calls";
import { STANCES } from "@/lib/calls";

type Stance = Call["stance"];
import { callThesis, outcomeLessons, updateContent } from "@/lib/calls-text";
import type { Locale } from "@/lib/i18n";

export type ResearchEventKind = "call" | "update" | "outcome";

export interface ResearchEvent {
  id: string;
  callId: string;
  at: string;
  kind: ResearchEventKind;
  update?: CallUpdate;
  fromStance?: Stance;
  toStance?: Stance;
  stanceOnly: boolean;
}

const KIND_PRIORITY: Record<ResearchEventKind, number> = {
  call: 0,
  update: 1,
  outcome: 2,
};

export function stanceChangeOf(update: CallUpdate): { from: Stance; to: Stance } | null {
  if (update.type !== "thesis-change") return null;
  const match = update.content.match(/stance:\s*([a-z]+)\s*(?:→|->|=>)\s*([a-z]+)/i);
  if (!match) return null;
  const from = STANCES.find((stance) => stance === match[1].toLowerCase());
  const to = STANCES.find((stance) => stance === match[2].toLowerCase());
  return from && to ? { from, to } : null;
}

export function isStanceOnlyUpdate(update: CallUpdate): boolean {
  if (!stanceChangeOf(update)) return false;
  return /^(?:立场调整|stance adjustment)\s+stance:\s*[a-z]+\s*(?:→|->|=>)\s*[a-z]+\s*$/i.test(
    update.content.trim(),
  );
}

export function researchEvents(record: CallRecord): ResearchEvent[] {
  const events: Array<ResearchEvent & { sequence: number }> = [
    {
      id: `call-${record.call.id}`,
      callId: record.call.id,
      at: record.call.calledAt,
      kind: "call",
      stanceOnly: false,
      sequence: 0,
    },
    ...record.updates.map((update, index) => {
      const change = stanceChangeOf(update);
      return {
        id: `update-${record.call.id}-${index}`,
        callId: record.call.id,
        at: update.at,
        kind: "update" as const,
        update,
        fromStance: change?.from,
        toStance: change?.to,
        stanceOnly: isStanceOnlyUpdate(update),
        sequence: index + 1,
      };
    }),
    ...(record.outcome
      ? [{
          id: `outcome-${record.call.id}`,
          callId: record.call.id,
          at: record.outcome.closedAt,
          kind: "outcome" as const,
          stanceOnly: false,
          sequence: record.updates.length + 1,
        }]
      : []),
  ];

  return events
    .sort((a, b) =>
      b.at.localeCompare(a.at) ||
      KIND_PRIORITY[b.kind] - KIND_PRIORITY[a.kind] ||
      b.sequence - a.sequence,
    )
    .map(({ sequence: _sequence, ...event }) => event);
}

export function latestResearchEvent(record: CallRecord): ResearchEvent {
  return researchEvents(record)[0];
}

export function sortRecordsByActivity(records: CallRecord[]): CallRecord[] {
  return records
    .map((record) => ({ record, event: latestResearchEvent(record) }))
    .sort((a, b) =>
      b.event.at.localeCompare(a.event.at) ||
      KIND_PRIORITY[b.event.kind] - KIND_PRIORITY[a.event.kind] ||
      a.record.call.id.localeCompare(b.record.call.id),
    )
    .map(({ record }) => record);
}

export function researchEventText(
  record: CallRecord,
  event: ResearchEvent,
  locale: Locale,
): string {
  if (event.kind === "outcome" && record.outcome) {
    return outcomeLessons(record.outcome, locale);
  }
  if (event.update) {
    return event.stanceOnly ? "" : updateContent(event.update, locale);
  }
  return callThesis(record.call, locale);
}

export function researchEventDisplayText(record: CallRecord, event: ResearchEvent, locale: Locale): string {
  const symbol = record.call.symbol.toUpperCase();
  if (symbol === "POIS" && event.kind === "update") {
    return locale === "zh"
      ? "当时我关注市值从 377 万美元高点回落后，成交量是否也在下降，以及价格能否企稳。"
      : "I was watching whether volume would fall after the $3.77M peak and whether the price could stabilize.";
  }
  if (symbol === "CLAUDIA" && event.kind === "update") {
    return locale === "zh"
      ? "当时我把新视频发布列为观察事件，想看看关注度能否持续，以及成交量会不会跟上。"
      : "I was watching new video releases to see whether attention and volume could be sustained.";
  }
  return researchEventText(record, event, locale);
}

export function researchEditorNote(record: CallRecord, locale: Locale): string | null {
  const symbol = record.call.symbol.toUpperCase();
  if (symbol === "PINO") {
    return locale === "zh"
      ? "编者注：原记录描述了我对上涨原因的理解，当时没有写明什么情况会推翻它。"
      : "Editor’s note: the original entry explained the rise but did not state what would disprove that interpretation.";
  }
  if (symbol === "TEXEL") {
    return locale === "zh"
      ? "补充说明：当时的担忧来自账号显示的地区。仅凭这一点无法判断团队所在地或项目是否涉及诈骗。"
      : "Additional note: the concern came from the region shown on the account. That alone does not establish the team’s location or whether the project is fraudulent.";
  }
  return null;
}
