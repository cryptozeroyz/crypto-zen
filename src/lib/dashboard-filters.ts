import type { CallRecord } from "@/lib/calls";
import { STANCES, VERDICTS } from "@/lib/calls";
import { sortRecordsByActivity } from "@/lib/research-events";
import { statusOf, type CallStatus } from "@/lib/calls-stats";

export const DASHBOARD_PAGE_SIZE = 20;

export interface DashboardFilters {
  status: CallStatus | "all";
  verdict: string[];
  chain: string[];
  stance: string[];
  narrative: string[];
  history: "all" | "exclude" | "only";
  sort: "activity" | "called";
  statsHistorical: boolean;
  page: number;
}

export const DEFAULT_DASHBOARD_FILTERS: DashboardFilters = {
  status: "all",
  verdict: [],
  chain: [],
  stance: [],
  narrative: [],
  history: "all",
  sort: "activity",
  statsHistorical: false,
  page: 1,
};

interface SearchParamsLike {
  get(name: string): string | null;
}

function listParam(params: SearchParamsLike, key: string, allowed?: readonly string[]): string[] {
  const values = params.get(key)?.split(",").map((value) => value.trim()).filter(Boolean) ?? [];
  return [...new Set(allowed ? values.filter((value) => allowed.includes(value)) : values)];
}

export function parseDashboardFilters(params: SearchParamsLike): DashboardFilters {
  const statusParam = params.get("status");
  const status = statusParam === "open" || statusParam === "closed" || statusParam === "expired" ? statusParam : "all";
  const verdict = status === "open" || status === "expired" ? [] : listParam(params, "verdict", VERDICTS);
  const historyParam = params.get("history");
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    status: verdict.length > 0 && status === "all" ? "closed" : status,
    verdict,
    chain: listParam(params, "chain"),
    stance: listParam(params, "stance", STANCES),
    narrative: listParam(params, "narrative"),
    history: historyParam === "exclude" || historyParam === "only" ? historyParam : "all",
    sort: params.get("sort") === "called" ? "called" : "activity",
    statsHistorical: params.get("statsHistory") === "include",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

export function dashboardSearch(filters: DashboardFilters): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.verdict.length > 0) params.set("verdict", filters.verdict.join(","));
  if (filters.chain.length > 0) params.set("chain", filters.chain.join(","));
  if (filters.stance.length > 0) params.set("stance", filters.stance.join(","));
  if (filters.narrative.length > 0) params.set("narrative", filters.narrative.join(","));
  if (filters.history !== "all") params.set("history", filters.history);
  if (filters.sort !== "activity") params.set("sort", filters.sort);
  if (filters.statsHistorical) params.set("statsHistory", "include");
  if (filters.page > 1) params.set("page", String(filters.page));
  const search = params.toString();
  return search ? `?${search}` : "";
}

export function mergeDashboardFilters(
  current: DashboardFilters,
  patch: Partial<DashboardFilters>,
  preservePage = false,
): DashboardFilters {
  const next: DashboardFilters = {
    ...current,
    ...patch,
    page: preservePage ? patch.page ?? current.page : patch.page ?? 1,
  };
  if (patch.status && patch.status !== "closed") next.verdict = [];
  if (patch.verdict && patch.status === undefined) next.status = patch.verdict.length > 0 ? "closed" : "all";
  return next;
}

export function applyDashboardFilters(records: CallRecord[], filters: DashboardFilters, now = Date.now()): CallRecord[] {
  const sorted = filters.sort === "called"
    ? [...records].sort((a, b) => b.call.calledAt.localeCompare(a.call.calledAt) || a.call.id.localeCompare(b.call.id))
    : sortRecordsByActivity(records);

  return sorted.filter((record) => {
    if (filters.status !== "all" && statusOf(record, now) !== filters.status) return false;
    if (filters.verdict.length > 0 && !filters.verdict.includes(record.outcome?.verdict ?? "none")) return false;
    if (filters.chain.length > 0 && !filters.chain.includes(record.call.chain)) return false;
    if (filters.stance.length > 0 && !filters.stance.includes(record.call.stance)) return false;
    if (filters.narrative.length > 0 && !filters.narrative.includes(record.call.narrativeType)) return false;
    if (filters.history === "exclude" && record.call.isHistorical) return false;
    if (filters.history === "only" && !record.call.isHistorical) return false;
    return true;
  });
}
