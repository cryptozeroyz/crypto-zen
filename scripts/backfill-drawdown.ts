/**
 * backfill-drawdown.ts —— 回填已复盘记录的 maxDrawdown，并核对判断后最高/最低市值
 *
 * 口径与线上复盘完全一致（src/lib/calls-extremes.ts）：
 * 判断 → 复盘窗口内的日线收盘序列，峰值从判断时价格起算；
 * K 线不可用的记录不改（回撤保持原值并在报告里点名）。
 *
 * 用法：
 *   npx tsx scripts/backfill-drawdown.ts                      # dry-run：逐条打印对比，不写文件
 *   npx tsx scripts/backfill-drawdown.ts --execute            # 只写 maxDrawdown
 *   npx tsx scripts/backfill-drawdown.ts --execute --extremes # 同时按 K 线覆盖最高/最低市值
 *   npx tsx scripts/backfill-drawdown.ts --execute --extremes --only=2026-11-13-3  # 只处理指定记录
 */

import fs from "fs";
import path from "path";
import { ProxyAgent, setGlobalDispatcher } from "undici";
import { CallRecordSchema, type CallRecord } from "../src/lib/calls";
import {
  callEpochSec,
  computePostCallExtremes,
  priceScaleOk,
  windowCandles,
  type PostCallExtremes,
} from "../src/lib/calls-extremes";
import { fetchGeckoDailyCandlesWindowDetailed } from "../src/lib/gecko";

/* 本机直连 geckoterminal 不稳定：有代理环境变量时让 fetch 走代理 */
const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
if (proxy) {
  try {
    setGlobalDispatcher(new ProxyAgent(proxy));
  } catch (e) {
    console.warn("代理设置失败，按直连继续:", (e as Error).message);
  }
}

const ROOT = path.resolve(__dirname, "..");
const FILE = path.join(ROOT, "content/calls.json");
const EXECUTE = process.argv.includes("--execute");
const WRITE_EXTREMES = process.argv.includes("--extremes");
/* --only=<callId>（可重复）：只处理指定记录，用于被上游限流挡住后定向补跑 */
const ONLY = process.argv
  .filter((a) => a.startsWith("--only="))
  .map((a) => a.slice("--only=".length).trim())
  .filter(Boolean);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function diffPct(from: number, to: number): string {
  if (!from || !to) return "—";
  const d = ((to - from) / from) * 100;
  return `${d >= 0 ? "+" : ""}${d.toFixed(1)}%`;
}

async function main() {
  const raw = fs.readFileSync(FILE, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const trailingNewline = raw.endsWith("\n");
  const records = JSON.parse(raw) as CallRecord[];
  const closed = records.filter((r) => r.outcome && (ONLY.length === 0 || ONLY.includes(r.call.id)));

  console.log(`\n=== 回撤回填（${EXECUTE ? "执行" : "dry-run"}${WRITE_EXTREMES ? "，同时覆盖高低点" : "，仅回撤"}）===`);
  console.log(`共 ${records.length} 条记录，其中 ${closed.length} 条已复盘\n`);

  const rows: string[] = [];
  const warnings: string[] = [];
  let ddChanged = 0;
  let unavailable = 0;
  let nulled = 0;

  for (const record of closed) {
    const { call } = record;
    const outcome = record.outcome!;
    /* 单次取数：先拿蜡烛再本地算，避免「第一次限流失败、第二次成功」被误判成没有数据 */
    const from = callEpochSec(call.calledAt);
    const to = callEpochSec(outcome.closedAt);
    let extremes: PostCallExtremes | null = null;
    let reason = "";
    let transient = false;
    if (!call.pairAddress) {
      reason = "缺 pairAddress";
    } else if (from === null || to === null) {
      reason = "时间无法解析";
    } else {
      const diag = await fetchGeckoDailyCandlesWindowDetailed(call.chain, call.pairAddress, from, to);
      const closes = windowCandles(diag.candles, from, to).map((c) => c.c);
      if (diag.status === 429 || diag.status >= 500 || diag.status === 0) {
        transient = true;
        reason = diag.status === 429 ? "上游限流 429（稍后重跑）" : diag.status === 0 ? "网络错误（稍后重跑）" : `上游 ${diag.status}（稍后重跑）`;
      } else if (closes.length === 0) {
        reason = `窗口内无日线（抓到 ${diag.candles.length} 根，HTTP ${diag.status}）`;
      } else if (!priceScaleOk(closes, call.priceAtCall, outcome.priceAtClose)) {
        reason = `价格尺度与记录不一致（首根 ÷ 判断时价 = ${(closes[0] / call.priceAtCall).toFixed(3)}，末根 ÷ 复盘价 = ${(closes[closes.length - 1] / outcome.priceAtClose).toFixed(3)}）`;
      } else {
        extremes = computePostCallExtremes({
          priceAtCall: call.priceAtCall,
          mcapAtCall: call.mcapAtCall,
          closes,
        });
      }
    }
    await sleep(3000); /* 上游免费额度约 30 次/分钟，留出余量 */
    if (!extremes) {
      unavailable++;
      const oldDd = outcome.maxDrawdown;
      if (!transient && oldDd !== null) {
        nulled++;
        outcome.maxDrawdown = null;
        rows.push(`${call.symbol.padEnd(11)} ${call.id}  K 线不可用：${reason} → 回撤 ${oldDd} → null（未知）`);
      } else {
        rows.push(`${call.symbol.padEnd(11)} ${call.id}  K 线不可用：${reason} → 回撤保持 ${oldDd ?? "null"}`);
      }
      continue;
    }
    const oldDd = outcome.maxDrawdown;
    const maxDiff = diffPct(outcome.maxMcapAfterCall, extremes.maxMcapAfterCall);
    const minDiff = diffPct(outcome.minMcapAfterCall, extremes.minMcapAfterCall);
    rows.push(
      `${call.symbol.padEnd(11)} ${call.id}  回撤 ${String(oldDd ?? "null").padStart(6)} → ${String(extremes.maxDrawdown).padStart(6)}  | 最高 ${outcome.maxMcapAfterCall} → ${extremes.maxMcapAfterCall} (${maxDiff}) | 最低 ${outcome.minMcapAfterCall} → ${extremes.minMcapAfterCall} (${minDiff}) | ${extremes.samples} 根日线${call.isHistorical ? " | 历史" : ""}`
    );
    const maxGap = Math.abs(outcome.maxMcapAfterCall - extremes.maxMcapAfterCall) / outcome.maxMcapAfterCall;
    const minGap = Math.abs(outcome.minMcapAfterCall - extremes.minMcapAfterCall) / outcome.minMcapAfterCall;
    if (maxGap > 0.05 || minGap > 0.05) {
      warnings.push(`${call.symbol}（${call.id}）高低点与 K 线口径差异 >5%：最高 ${maxDiff}，最低 ${minDiff}`);
    }
    if (oldDd !== extremes.maxDrawdown) ddChanged++;
    outcome.maxDrawdown = extremes.maxDrawdown;
    if (WRITE_EXTREMES) {
      outcome.maxMcapAfterCall = extremes.maxMcapAfterCall;
      outcome.minMcapAfterCall = extremes.minMcapAfterCall;
    }
  }

  for (const row of rows) console.log(row);
  console.log(`\n汇总：回撤变化 ${ddChanged} 条；K 线不可用 ${unavailable} 条（其中确认无法计算、原回撤改为 null ${nulled} 条）；高低点差异 >5% ${warnings.length} 条`);
  for (const w of warnings) console.log(`  ⚠ ${w}`);

  if (!EXECUTE) {
    console.log("\n[dry-run] 未写入任何文件。确认无误后加 --execute 执行。");
    return;
  }

  /* 写前整库过 schema：任何一条不合法就中止，绝不写出半成品 */
  for (const record of records) {
    const parsed = CallRecordSchema.safeParse(record);
    if (!parsed.success) {
      throw new Error(`记录 ${record.call.id} 校验失败：${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
    }
  }

  const text = JSON.stringify(records, null, 1).replace(/\n/g, eol) + (trailingNewline ? eol : "");
  fs.writeFileSync(FILE, text);
  console.log(`\n[execute] 已写入 content/calls.json（${records.length} 条；${WRITE_EXTREMES ? "回撤 + 高低点" : "仅回撤"}）`);
}

main().catch((e) => {
  console.error("回填失败:", e);
  process.exit(1);
});
