// 把 cue 表变成具体计划（和 Remotion 里 SfxTrack 用同一个算法）
// 用法：node dump_plan.mjs <sfxCues.json> [种子=7] [整体音量=0.55] > plan.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { planSfx } = await import(pathToFileURL(path.join(here, '..', 'sfxPlan.mjs')).href);
const index = JSON.parse(fs.readFileSync(path.join(here, '..', 'sfxIndex.json'), 'utf8'));
const cues = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const seed = Number(process.argv[3] || 7);
const gain = Number(process.argv[4] || 0.55);
process.stdout.write(JSON.stringify(planSfx(cues, index, { seed, gain }), null, 1));
