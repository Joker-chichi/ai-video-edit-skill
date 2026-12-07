// 音效编排：把"在第几秒发生了什么"变成具体放哪个文件、多响、什么音高。
// ES 模块，Remotion（Sfx.tsx）和检查脚本（tools/dump_plan.mjs → sfx_timeline.py）共用这一份，保证听到的和图上画的一致。
//
// cue 写法：{ at: 秒, cat: 'pop', tier?: 'main'|'support'|'ambient', align?: 'start'|'peak', size?: 's'|'m'|'l', pick?: 3, db?: 0, note?: '说明' }
//   at     动作发生的那一刻（画面变化那一帧 / 说出那个字）
//   tier   主动作 main（实）、配角 support（轻）、环境 ambient（很淡）。同一时刻只有一个 main。
//   align  'peak'：音效最响那一下对准 at（whoosh / riser / rewind 默认）；'start'：从 at 开始响（其他默认）
//   size   按时长挑轻重：s 最短的三分之一，l 最长的三分之一（例：小标签 pop 用 s，大卡片用 l）
//   pick   指定变体编号（1 起），不指定就随机，并避开这一类最近用过的 6 个
//   db     额外增减
//   len    只放前多少秒（末尾 0.12 秒淡出），例：打字声跟着画面里的字打完就停

export const TIER_DB = { main: 0, support: -10, ambient: -18 };
// 有些类天生就"冲"（低频闷响、长铺底），默认先压一点
export const CAT_DB = { stamp: -4, impact: -3, whoosh: -3, typing: -6, applause: -6, suspense: -6, heartbeat: -3, drumroll: -4, riser: -2,
  // 明亮的音调类：最响那一下很冲，按全片检查结果统一先压
  ding: -8, correct: -8, power: -8, sparkle: -6, question: -7, scan: -7, notify: -4, flip: -4, dismiss: -4, pop: -4, wrong: -4, up: -3 };
const PEAK_ALIGN = new Set(['whoosh', 'riser', 'rewind', 'up', 'sparkle', 'drumroll', 'suspense']);
const JITTER = { main: { db: 1, pitch: 0.03 }, support: { db: 2, pitch: 0.05 }, ambient: { db: 2, pitch: 0.05 } };

// 固定种子的随机数（mulberry32），同一份 cue + 同一个种子，重渲结果完全一样
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bySize(items, size) {
  if (!size || items.length < 3) return items;
  const sorted = [...items].sort((x, y) => x.d - y.d);
  const n = sorted.length;
  const cut = { s: [0, Math.ceil(n / 3)], m: [Math.floor(n / 3), Math.ceil((2 * n) / 3)], l: [Math.floor((2 * n) / 3), n] }[size];
  return sorted.slice(cut[0], cut[1]);
}

/**
 * @param {Array<object>} cues
 * @param {{cats: Record<string, {zh: string, items: {f: string, d: number, p: number}[]}>}} index
 * @param {{seed?: number, gain?: number}} [opt]  gain：整体音量倍数（音效偏大是最常见的反馈，默认 0.55）
 * @returns {Array<{at:number,start:number,file:string,cat:string,tier:string,vol:number,pitch:number,dur:number,peakAt:number,note?:string}>}
 */
export function planSfx(cues, index, opt) {
  const seed = (opt && opt.seed) || 7;
  const gain = opt && opt.gain != null ? opt.gain : 0.55;
  const rand = rng(seed);
  const recent = {}; // 每类最近用过的几个文件，挑的时候避开
  const sorted = [...cues].sort((x, y) => x.at - y.at);
  return sorted.map((c) => {
    const cat = index.cats[c.cat];
    if (!cat || !cat.items.length) throw new Error(`音效库里没有这一类：${c.cat}`);
    const tier = c.tier || 'main';
    let item;
    if (c.pick) {
      item = cat.items[c.pick - 1];
      if (!item) throw new Error(`${c.cat} 没有第 ${c.pick} 个`);
    } else {
      const pool = bySize(cat.items, c.size);
      const avoid = (recent[c.cat] || []).slice(-Math.min(6, pool.length - 1));
      const fresh = pool.filter((x) => !avoid.includes(x.f));
      item = (fresh.length ? fresh : pool)[Math.floor(rand() * (fresh.length || pool.length))];
    }
    recent[c.cat] = [...(recent[c.cat] || []), item.f];
    const j = JITTER[tier];
    const db = TIER_DB[tier] + (CAT_DB[c.cat] || 0) + (c.db || 0) + (rand() * 2 - 1) * j.db;
    const pitch = 1 + (rand() * 2 - 1) * j.pitch;
    const align = c.align || (PEAK_ALIGN.has(c.cat) ? 'peak' : 'start');
    // 变调用 toneFrequency 不改时长，所以最响点位置不变
    const start = align === 'peak' ? c.at - item.p : c.at;
    return {
      at: c.at, start, file: item.f, cat: c.cat, tier,
      vol: +(gain * Math.pow(10, db / 20)).toFixed(4), pitch: +pitch.toFixed(4),
      dur: c.len ? Math.min(item.d, c.len) : item.d, peakAt: item.p, note: c.note, cut: !!c.len && c.len < item.d,
    };
  });
}

