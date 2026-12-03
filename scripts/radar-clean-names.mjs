/**
 * radar-clean-names.mjs —— P2-1 存量清洗：修复被 GeckoTerminal 池名污染的代币名称
 * 对象：name 形如 "XXX / SOL"（池名）的代币；用 DexScreener 主池的真实 name/symbol 回填。
 * 用法（VPS）：cd /home/crypto/app && set -a && . ./.env && set +a && node scripts/radar-clean-names.mjs
 * 幂等，可重复运行；运行前建议先备份（radar-backup.mjs）。
 */

import Database from "better-sqlite3";

const DB_PATH = process.env.RADAR_DB_PATH || "/home/crypto/data/radar.db";
const DEX = "https://api.dexscreener.com";

const db = new Database(DB_PATH);
db.pragma("busy_timeout = 5000");

const dirty = db
  .prepare("SELECT id, chain, address, symbol, name FROM tokens WHERE name LIKE '% / %' AND is_simulated = 0")
  .all();
console.log(`[clean-names] 待清洗 ${dirty.length} 个代币`);
if (dirty.length === 0) process.exit(0);

const pickBest = (pairs, ca, chain) => {
  const own = pairs.filter(
    (p) => (p?.baseToken?.address ?? "").toLowerCase() === ca.toLowerCase() && p.chainId === chain
  );
  return own.sort((a, b) => (b?.liquidity?.usd ?? 0) - (a?.liquidity?.usd ?? 0))[0] ?? null;
};

let fixed = 0;
for (let i = 0; i < dirty.length; i += 30) {
  const batch = dirty.slice(i, i + 30);
  const res = await fetch(`${DEX}/latest/dex/tokens/${batch.map((t) => t.address).join(",")}`);
  if (!res.ok) {
    console.error(`[clean-names] dex HTTP ${res.status}，跳过本批`);
    continue;
  }
  const json = await res.json();
  const pairs = json?.pairs ?? [];
  for (const t of batch) {
    const best = pickBest(pairs, t.address, t.chain);
    const name = best?.baseToken?.name?.slice(0, 100);
    const symbol = best?.baseToken?.symbol?.slice(0, 40);
    if (!name || name.includes(" / ")) continue; // dex 也没有更好数据就跳过
    db.prepare("UPDATE tokens SET name = ?, symbol = ? WHERE id = ?").run(name, symbol ?? t.symbol, t.id);
    console.log(`[clean-names] ${t.name} → ${name} ($${symbol ?? t.symbol})`);
    fixed++;
  }
  await new Promise((r) => setTimeout(r, 400)); // 温和限速
}
console.log(`[clean-names] 完成：修复 ${fixed}/${dirty.length}`);
