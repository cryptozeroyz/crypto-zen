/**
 * backfill-calls-en.ts —— 存量 Track Record 英文补齐（默认 dry-run）
 *
 * 流程：登录线上后台 → 逐条调「补译」预览接口拿补丁（接口不写库）→ 本地 applySetTranslations → 一次提交、一次部署。
 * 为什么不在后台逐条写：每条写入都是一次 GitHub 提交 + 一次部署重启，25 条就是 25 次。
 *
 * 用法：
 *   ADMIN_PASSWORD=... npx tsx scripts/backfill-calls-en.ts            # dry-run：只拉补丁并打印，不写文件
 *   ADMIN_PASSWORD=... npx tsx scripts/backfill-calls-en.ts --apply    # 写入 content/calls.json（之后自行 commit + push）
 *
 * 环境变量：
 *   ADMIN_PASSWORD       后台密码（也可用 ADMIN_PASSWORD_FILE 指向本地文件；值绝不打印、绝不写入仓库）
 *   SITE_URL             默认 https://cryptozen.fun
 *
 * 安全：--apply 前会校验本地 content/calls.json 与线上记录完全一致（补丁按更新下标定位，基线必须相同），
 *       不一致就中止并提示先同步，避免把线上较新的内容覆盖掉。
 */

import fs from "fs";
import path from "path";
import { ProxyAgent, setGlobalDispatcher } from "undici";
import { CallRecordSchema, type CallRecord, type TranslationPatch } from "../src/lib/calls";
import { applySetTranslations } from "../src/lib/calls-store";

/* 本机直连境外服务不稳定：有代理环境变量时让 fetch 走代理 */
const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
if (proxy) {
  try {
    setGlobalDispatcher(new ProxyAgent(proxy));
  } catch (e) {
    console.warn("代理设置失败，按直连继续:", (e as Error).message);
  }
}

const ROOT = path.resolve(__dirname, "..");
const CALLS_FILE = path.join(ROOT, "content/calls.json");
const APPLY = process.argv.includes("--apply");
const SITE = (process.env.SITE_URL ?? "https://cryptozen.fun").replace(/\/+$/, "");

/* ---------- 密码：只读环境变量/文件，不打印 ---------- */

function readPassword(): string {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD.trim();
  const file = process.env.ADMIN_PASSWORD_FILE;
  if (file && fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();
  console.error("缺少后台密码：请设置 ADMIN_PASSWORD 或 ADMIN_PASSWORD_FILE");
  process.exit(1);
}

/* ---------- HTTP（手写 cookie，不引入额外依赖） ---------- */

let cookie = "";

async function api(
  method: "GET" | "POST",
  urlPath: string,
  body?: unknown
): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${SITE}${urlPath}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(120_000),
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    /* 只保留 name=value（丢弃 Path/HttpOnly 等属性） */
    cookie = setCookie
      .split(/,(?=[^;]+=[^;]+)/)
      .map((c) => c.split(";")[0].trim())
      .filter(Boolean)
      .join("; ");
  }
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = { message: text.slice(0, 200) };
  }
  return { status: res.status, json };
}

/* ---------- 文件格式：原样保留（缩进 / 换行） ---------- */

function serializeLike(raw: string, records: CallRecord[]): string {
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const text = JSON.stringify(records, null, 1);
  return eol === "\r\n" ? text.replace(/\n/g, "\r\n") : text;
}

/* ---------- 主流程 ---------- */

async function main() {
  const password = readPassword();

  const login = await api("POST", "/api/admin/login", { password });
  if (login.status !== 200 || login.json.ok !== true) {
    console.error(`登录失败（${login.status}）：${String(login.json.message ?? "未知错误")}`);
    process.exit(1);
  }

  const list = await api("GET", "/api/admin/calls");
  if (list.status !== 200 || !Array.isArray(list.json.records)) {
    console.error(`读取判断列表失败（${list.status}）：${String(list.json.message ?? "未知错误")}`);
    process.exit(1);
  }
  const remote = list.json.records as CallRecord[];
  console.log(`线上记录：${remote.length} 条（${APPLY ? "写入模式" : "dry-run，不写文件"}）`);

  const raw = fs.readFileSync(CALLS_FILE, "utf8");
  const local = JSON.parse(raw) as CallRecord[];
  const sameBase = JSON.stringify(local) === JSON.stringify(remote);
  if (!sameBase) {
    console.warn("⚠ 本地 content/calls.json 与线上不一致：补丁按更新下标定位，--apply 会中止。");
    console.warn("  请先 git pull --rebase 同步线上内容后重跑。");
  }

  const patches: Record<string, TranslationPatch> = {};
  const failed: string[] = [];
  const t0 = Date.now();

  for (const [i, record] of remote.entries()) {
    const id = record.call.id;
    const t = Date.now();
    const r = await api("POST", "/api/admin/calls/translate", { id, preview: true });
    const res0 = (r.json.results as Array<Record<string, unknown>> | undefined)?.[0];
    if (r.status !== 200 || r.json.ok !== true || !res0) {
      failed.push(id);
      console.log(`[${i + 1}/${remote.length}] ✗ ${id}：${String(r.json.message ?? "接口异常")}`);
      continue;
    }
    if (res0.translated !== true) {
      const note = res0.note ?? res0.error ?? "无补丁";
      console.log(`[${i + 1}/${remote.length}] – ${id}：${String(note)}`);
      continue;
    }
    patches[id] = res0.patch as TranslationPatch;
    const p = res0.patch as TranslationPatch;
    const parts = [
      Object.keys(p.call ?? {}).length ? `判断 ${Object.keys(p.call ?? {}).length} 项` : "",
      Object.keys(p.updates ?? {}).length ? `更新 ${Object.keys(p.updates ?? {}).length} 条` : "",
      p.outcome?.lessonsEn ? "复盘 1 条" : "",
    ].filter(Boolean);
    const missing = (res0.missing as string[] | undefined) ?? [];
    console.log(
      `[${i + 1}/${remote.length}] ✓ ${id}：${parts.join("、")}` +
        `${missing.length ? `（未译出：${missing.join("、")}）` : ""} · ${((Date.now() - t) / 1000).toFixed(1)}s`
    );
  }

  console.log(
    `\n合计：可写入 ${Object.keys(patches).length} 条，失败 ${failed.length} 条，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`
  );
  if (failed.length > 0) console.log(`失败记录（可重跑，只补缺失部分）：${failed.join("、")}`);

  if (!APPLY) {
    console.log("\ndry-run 结束，未写文件。确认无误后加 --apply 写入 content/calls.json。");
    return;
  }
  if (!sameBase) {
    console.error("本地与线上基线不一致，已中止写入。");
    process.exit(1);
  }

  let next = local;
  for (const [id, patch] of Object.entries(patches)) {
    next = applySetTranslations(next, id, patch);
  }
  /* 落盘前整体过一遍 schema：任何不合规的译文都不该进仓库 */
  const validated = next.map((r) => CallRecordSchema.parse(r));
  const out = serializeLike(raw, validated);
  if (out === raw) {
    console.log("文件内容无变化，未写入。");
    return;
  }
  fs.writeFileSync(CALLS_FILE, out, "utf8");
  console.log(`已写入 ${path.relative(ROOT, CALLS_FILE)}（${Object.keys(patches).length} 条记录）。`);
  console.log("下一步：检查 diff → git commit → git push（推送即部署）。");
}

main().catch((e: unknown) => {
  console.error("脚本异常：", e instanceof Error ? e.message : String(e));
  process.exit(1);
});
