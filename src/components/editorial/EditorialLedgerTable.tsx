"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getTr, verdictLabel } from "@/components/dashboard/tr";
import { safeTokenSlug } from "@/lib/coin-format";
import { statusOf } from "@/lib/calls-stats";
import { latestResearchEvent, researchEventDisplayText } from "@/lib/research-events";
import type { CallRecord } from "@/lib/calls";
import type { Locale } from "@/lib/i18n";

export default function EditorialLedgerTable({ records, locale }: { records: CallRecord[]; locale: Locale }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [changes, setChanges] = useState<Record<string, number>>({});
  const tr = getTr(locale);
  const addresses = [...new Set(records.map((record) => record.call.contractAddress))];
  const addressKey = addresses.join(",");

  useEffect(() => {
    if (!addressKey) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/market?type=prices&cas=${encodeURIComponent(addressKey)}`);
        const json = await response.json();
        if (cancelled || !json?.prices) return;
        setChanges(Object.fromEntries(Object.entries(json.prices).map(([address, value]) => [address, Number((value as { change24h?: number }).change24h ?? 0)])));
      } catch {}
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [addressKey]);

  const copy = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = address;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(address);
    window.setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="ed-table-scroll">
      <table className="ed-ledger-table">
        <thead><tr><th>Token / CA</th><th>{locale === "zh" ? "叙事" : "Narrative"}</th><th>{locale === "zh" ? "阶段" : "Stage"}</th><th>24h</th><th>{locale === "zh" ? "研究命题" : "Research thesis"}</th></tr></thead>
        <tbody>
          {records.map((record) => {
            const { call } = record;
            const event = latestResearchEvent(record);
            const status = record.outcome ? verdictLabel(record.outcome.verdict, tr) : statusOf(record) === "expired" ? tr["status.expired"] : tr["status.open"];
            const change = changes[call.contractAddress];
            return (
              <tr key={call.id} data-status={record.outcome?.verdict ?? "open"}>
                <td>
                  <Link className="ed-token" href={`/${locale}/token/${safeTokenSlug(call.symbol)}#call-${call.id}`}>{call.symbol}<small>{call.chain}</small></Link>
                  <button className="ed-copy-ca" type="button" onClick={() => void copy(call.contractAddress)} title={locale === "zh" ? "复制完整合约地址" : "Copy full contract address"}>
                    {copied === call.contractAddress ? "COPIED" : `${call.contractAddress.slice(0, 4)}…${call.contractAddress.slice(-4)}`}
                  </button>
                </td>
                <td>{call.narrativeType}</td>
                <td><span className={`ed-tag${record.outcome ? " ed-stage-review" : " ed-stage-watch"}`}>{status}</span></td>
                <td className={change === undefined ? "" : change >= 0 ? "ed-up" : "ed-down"}>{change === undefined ? "—" : `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`}</td>
                <td className="ed-thesis">{researchEventDisplayText(record, event, locale) || (locale === "zh" ? "本次调整未附说明" : "No reason given for this change")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
