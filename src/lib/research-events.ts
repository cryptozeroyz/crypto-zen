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
