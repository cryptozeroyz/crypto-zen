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
    <span className="cz-disclosures">
      <span className={`cz-badge${disclosure.position === "holding" ? " stance" : ""}`}>{position}</span>
      {disclosure.sponsored && <span className="cz-badge historical">{labels.sponsored}</span>}
      {disclosure.referral && <span className="cz-badge historical">{labels.referral}</span>}
      {record.call.isHistorical && historicalLabel && <span className="cz-badge historical">⚑ {historicalLabel}</span>}
    </span>
  );
}
