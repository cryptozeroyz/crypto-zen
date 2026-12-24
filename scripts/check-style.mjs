#!/usr/bin/env node
/**
 * check-style.mjs —— 设计基线检查（P0）
 *
 * 规则：全站禁止小于 12px 的字号（tokens.css 的 --ui-text-xs 是下限）。
 *
 * - 严格区（新设计系统）：tokens.css / ui.css / site.css / reading.css、
 *   src/components/{ui,shell,works,reading}/**、文章页用到的三个客户端组件、
 *   src/app/[locale]/{page.tsx,work/**,writing/**} —— 出现违规即退出码 1。
 * - 旧区（ed-* / cz-*，P2 / P3 迁移中）：只统计数量，不失败。
 *   每迁移完一个页面，就把它的路径加进 STRICT，违规数会随之归零。
 */

import fs from "node:fs";
import path from "node:path";

const MIN_PX = 12;
const ROOT = process.cwd();

const STRICT = [
  "src/app/tokens.css",
  "src/app/ui.css",
  "src/app/site.css",
  "src/components/ui",
  "src/components/shell",
  "src/components/works",
  "src/app/reading.css",
  "src/app/track.css",
  "src/app/radar.css",
  "src/components/reading",
  "src/components/DexChart.tsx",
  "src/components/RandomPostButton.tsx",
  "src/components/BookmarkButton.tsx",
  "src/app/[locale]/page.tsx",
  "src/app/[locale]/work",
  "src/app/[locale]/writing",
  /* 投研与雷达已迁移到新设计系统（未使用的 RadarNav / CoverageBar 仍是旧区） */
  "src/app/[locale]/dashboard",
  "src/app/[locale]/token",
  "src/app/[locale]/radar/page.tsx",
  "src/app/[locale]/radar/narrative",
  "src/components/CoinAvatar.tsx",
  "src/components/dashboard/TrackRecordClient.tsx",
  "src/components/dashboard/ResearchEventRow.tsx",
  "src/components/dashboard/DisclosureBadges.tsx",
  "src/components/dashboard/ShareCallButton.tsx",
  "src/components/dashboard/CopyCaButton.tsx",
  "src/components/dashboard/CallKline.tsx",
  "src/components/dashboard/Sparkline.tsx",
  "src/components/dashboard/tr.ts",
  "src/components/radar/LifecycleBadge.tsx",
  "src/components/radar/LineChart.tsx",
  "src/components/radar/HeatmapGrid.tsx",
  "src/components/radar/RotationMatrix.tsx",
  "src/components/radar/MarketSocialMatrix.tsx",
  "src/components/radar/HeatChart.tsx",
  "src/components/radar/RadarFooter.tsx",
  "src/components/radar/SocialPanel.tsx",
  "src/components/radar/FeedbackWidget.tsx",
  "src/components/radar/Sparkline.tsx",
];

const PATTERNS = [/font-size:\s*(\d+(?:\.\d+)?)px/g, /text-\[(\d+(?:\.\d+)?)px\]/g];

function walk(target) {
  const abs = path.isAbsolute(target) ? target : path.join(ROOT, target);
  if (!fs.existsSync(abs)) return [];
  const stat = fs.statSync(abs);
  if (stat.isFile()) return [abs];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(abs, entry.name);
    if (entry.isDirectory()) return walk(child);
    return /\.(css|tsx|ts)$/.test(entry.name) ? [child] : [];
  });
}

function violationsIn(file) {
  const text = fs.readFileSync(file, "utf8");
  const found = [];
  for (const pattern of PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const value = Number(match[1]);
      if (value < MIN_PX) {
        const line = text.slice(0, match.index).split("\n").length;
        found.push({ file: path.relative(ROOT, file).replaceAll("\\", "/"), line, value });
      }
    }
  }
  return found;
}

const strictFiles = new Set(STRICT.flatMap((target) => walk(target)).map((file) => path.resolve(file)));
const allFiles = walk("src");

const strictViolations = [...strictFiles].flatMap((file) => violationsIn(file));
const legacyFiles = allFiles.filter((file) => !strictFiles.has(path.resolve(file)));
const legacyViolations = legacyFiles.flatMap((file) => violationsIn(file));

if (strictViolations.length > 0) {
  console.error(`✗ 严格区发现 ${strictViolations.length} 处小于 ${MIN_PX}px 的字号：`);
  for (const item of strictViolations) {
    console.error(`  ${item.file}:${item.line} → ${item.value}px`);
  }
} else {
  console.log(`✓ 严格区（${strictFiles.size} 个文件）无小于 ${MIN_PX}px 的字号`);
}

console.log(
  `· 旧区待迁移：${legacyFiles.length} 个文件里还有 ${legacyViolations.length} 处小于 ${MIN_PX}px 的字号（P2 / P3 迁移后清零）`,
);

process.exit(strictViolations.length > 0 ? 1 : 0);
