import type { CallRecord } from "@/lib/calls";
import type { DisclosureLabels } from "@/components/dashboard/tr";

export default function DisclosureBadges({ record, labels, historicalLabel }: { record: CallRecord; labels: DisclosureLabels; historicalLabel?: string }) {
  const disclosure = record.call.disclosure;
  const position =
    disclosure.position === "holding"
      ? labels.holding
      : disclosure.position === "sold"
        ? labels.sold
        : disclosure.position === "none"
          ? labels.none
          : labels.unknown;

  return (
    <span className="tr-badges">
      <span className={disclosure.position === "holding" ? "tr-badge tr-badge--accent" : "tr-badge"}>{position}</span>
      {disclosure.sponsored && <span className="tr-badge tr-badge--warn">{labels.sponsored}</span>}
      {disclosure.referral && <span className="tr-badge tr-badge--warn">{labels.referral}</span>}
      {record.call.isHistorical && historicalLabel && <span className="tr-badge tr-badge--warn">⚑ {historicalLabel}</span>}
    </span>
  );
}
