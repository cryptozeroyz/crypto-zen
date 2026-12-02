/**
 * seeds.ts —— 首批叙事种子（创始人可随后在后台增删改）
 * 只在 narratives 表为空时导入一次（INSERT OR IGNORE 幂等），
 * 之后以数据库为准；keywords 供 AI 分类提示词使用。
 */

import type Database from "better-sqlite3";

export interface SeedNarrative {
  slug: string;
  name_en: string;
  name_zh: string;
  category: string;
  keywords: string;
}

export const SEED_NARRATIVES: SeedNarrative[] = [
  { slug: "ai-agents", name_en: "AI Agents", name_zh: "AI 代理", category: "ai", keywords: "AI agent, autonomous agent, agent framework, agentic, eliza, virtuals, ai16z" },
  { slug: "ai-personalities", name_en: "AI Personalities & Creators", name_zh: "AI 角色与虚拟创作者", category: "ai", keywords: "AI influencer, virtual character, AI companion, AI idol, AI 角色, claudia" },
  { slug: "ai-trading-tools", name_en: "AI Trading & Bots", name_zh: "AI 交易工具", category: "ai", keywords: "trading bot, AI signal, copy trading, quant, sniper, trading agent" },
  { slug: "dog-coins", name_en: "Dog Coins", name_zh: "狗币", category: "animal", keywords: "dog, shiba, inu, doge, wif, bonk, puppy, doggo, 狗" },
  { slug: "cat-coins", name_en: "Cat Coins", name_zh: "猫币", category: "animal", keywords: "cat, kitty, neko, popcat, michi, 猫" },
  { slug: "other-animals", name_en: "Other Animal Memes", name_zh: "其他动物梗", category: "animal", keywords: "penguin, hippo, squirrel, frog, monkey, ape, gorilla, zoo, capybara" },
  { slug: "internet-culture", name_en: "Internet Culture & Classic Memes", name_zh: "互联网经典梗", category: "culture", keywords: "pepe, wojak, npc, chad, 4chan, rage comic, classic meme, 梗" },
  { slug: "tiktok-memes", name_en: "TikTok & Social Trends", name_zh: "TikTok 与社媒热梗", category: "culture", keywords: "tiktok, viral, reels, trending sound, instagram, shorts" },
  { slug: "chinese-memes", name_en: "Chinese Community Memes", name_zh: "中文社区梗", category: "culture", keywords: "中文, 熊猫, 币安社区, chinese meme, asia culture, 中文梗" },
  { slug: "elon-musk", name_en: "Elon Musk Concepts", name_zh: "马斯克概念", category: "people", keywords: "elon, musk, tesla, spacex, grok, xai, mars" },
  { slug: "polifi", name_en: "PolitiFi", name_zh: "政治叙事", category: "people", keywords: "trump, biden, election, president, political, maga, 政治" },
  { slug: "celebrity", name_en: "Celebrity & KOL Coins", name_zh: "名人与 KOL 币", category: "people", keywords: "celebrity, influencer, kol, singer, athlete, streamer" },
  { slug: "charity-causes", name_en: "Charity & Social Causes", name_zh: "慈善与公益", category: "culture", keywords: "charity, donation, cancer, medical, give back, 公益" },
  { slug: "launchpad-platforms", name_en: "Launchpads & Platforms", name_zh: "发射台与平台币", category: "infra", keywords: "launchpad, pump.fun, raydium, launchlab, four.meme, platform token, 发射台" },
  { slug: "defi-experiments", name_en: "DeFi Experiments", name_zh: "DeFi 新实验", category: "defi", keywords: "yield, vault, perp, dex, lending, staking, restaking, points" },
  { slug: "rwa", name_en: "RWA", name_zh: "RWA 现实资产", category: "defi", keywords: "real world asset, tokenized, treasury, bond, gold, rwa" },
  { slug: "depin", name_en: "DePIN", name_zh: "DePIN 物理设施", category: "infra", keywords: "depin, iot, wireless, compute network, storage network, sensor" },
  { slug: "gaming", name_en: "Gaming & Metaverse", name_zh: "游戏与元宇宙", category: "gaming", keywords: "game, gamefi, metaverse, play to earn, game token, 游戏" },
  { slug: "nft-pfp", name_en: "NFT & PFP Projects", name_zh: "NFT 与头像项目", category: "culture", keywords: "nft, pfp, collectible, art, nft community, 头像" },
  { slug: "privacy", name_en: "Privacy", name_zh: "隐私", category: "infra", keywords: "privacy, anonymous, zk, mixer, confidential, 隐私" },
  { slug: "infra", name_en: "Chains & Infrastructure", name_zh: "公链与基础设施", category: "infra", keywords: "layer1, layer2, bridge, oracle, infrastructure, rpc, 公链" },
  { slug: "prediction-markets", name_en: "Prediction Markets", name_zh: "预测市场", category: "defi", keywords: "prediction, betting, odds, polymarket, forecast" },
  { slug: "community-takeover", name_en: "Community Takeovers", name_zh: "社区接管", category: "culture", keywords: "cto, community takeover, abandoned token, revival, 社区接管" },
];

/** 表为空时导入种子（幂等）；返回导入条数 */
export function seedNarrativesIfEmpty(db: Database.Database): number {
  const n = (db.prepare("SELECT COUNT(*) AS n FROM narratives").get() as { n: number }).n;
  if (n > 0) return 0;
  const insert = db.prepare(
    `INSERT OR IGNORE INTO narratives (slug, name_en, name_zh, category, keywords)
     VALUES (?, ?, ?, ?, ?)`
  );
  let count = 0;
  db.transaction(() => {
    for (const s of SEED_NARRATIVES) {
      count += insert.run(s.slug, s.name_en, s.name_zh, s.category, s.keywords).changes;
    }
  })();
  return count;
}
