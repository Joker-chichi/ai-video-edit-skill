// 通用画面密度层（每期复制到工程 src/，和 Type.tsx 放一起）
// 一个画面分三层：主角 1 个（带回弹的主动作，用 Num / Props 里的组件）+ 配角 2–4 个（出场后只轻漂浮）+ 环境层（虚化的界面碎片，让画面"满"）。
// 同一段里元素只加不减，一个接一个累积，到换段时用 Accum 的 clearAt 一起清场。
//   Ambient  环境层：一圈虚化的界面碎片（终端、文档、图表、文件），避开人物区域，慢慢漂
//   Chip     状态胶囊：圆点 + 文字（+ 可选进度），比如"AI 干活中 49%"
//   Tag      斜贴标签：贴纸感的短词，比如"看不过来了"
//   MiniList 小列表：一行一行弹出来，每行可以到点打勾
//   Accum    累积容器：每个元素到点出场，clearAt 时一起退场
import React from 'react';
import { FONT, outCubic, outBack } from './Type';

export const LC = { ink: '#E6E9EE', sub: '#81858D', card: '#16181C', light: '#E8ECF1', dark: '#0A0B0E', ice: '#8FA9CC', gold: '#E8B34A', green: '#5FB257', red: '#E5484D', claude: '#D97757' };
const SHADOW = '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)';
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerpN = (a: number, b: number, p: number) => a + (b - a) * p;
const checkAt = (i: number) => 1.6 + i * 0.55; // 第 i 块碎片被打钩的时刻
const rnd = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ── 环境层 ──
type Frag = 'term' | 'doc' | 'chart' | 'file';
const FragBody: React.FC<{ kind: Frag; w: number; seed: number; accent: string }> = ({ kind, w, seed, accent }) => {
  const lines = (n: number, light: boolean) => Array.from({ length: n }).map((_, i) => (
    <div key={i} style={{ height: 7, borderRadius: 4, marginTop: 9, width: `${45 + rnd(seed + i) * 50}%`,
      background: light ? 'rgba(10,11,14,0.18)' : i % 3 === 1 ? accent : 'rgba(230,233,238,0.22)' }} />
  ));
  if (kind === 'file') {
    const names = ['周报.docx', '数据.xlsx', 'prompt.md', 'skill.json', '分镜.png', 'review.pdf'];
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderRadius: 12, background: 'rgba(22,24,28,0.92)', border: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ width: 22, height: 26, borderRadius: 4, background: accent }} />
        <span style={{ fontFamily: FONT('code'), fontSize: 18, color: LC.ink }}>{names[Math.floor(rnd(seed) * names.length)]}</span>
      </div>
    );
  }
  const light = kind === 'doc';
  return (
    <div style={{ width: w, padding: '12px 16px 16px', borderRadius: 14, background: light ? 'rgba(150,158,170,0.55)' : 'rgba(22,24,28,0.94)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div style={{ display: 'flex', gap: 6 }}>{['#E5484D', '#E8B34A', '#5FB257'].map((c) => <div key={c} style={{ width: 9, height: 9, borderRadius: 5, background: c, opacity: 0.8 }} />)}</div>
      {kind === 'chart' ? (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: w * 0.4, marginTop: 12 }}>
          {Array.from({ length: 7 }).map((_, i) => <div key={i} style={{ flex: 1, height: `${25 + rnd(seed + i * 3) * 75}%`, borderRadius: 3, background: i === 5 ? accent : 'rgba(230,233,238,0.25)' }} />)}
        </div>
      ) : lines(kind === 'term' ? 6 : 5, light)}
    </div>
  );
};

export type Rect = { x: number; y: number; w: number; h: number };
export const Ambient: React.FC<{
  t: number; T: number; count?: number; avoid?: Rect[]; seed?: number; accent?: string; out?: number; area?: Rect; opacity?: number;
  size?: number;   // 碎片大小倍数
  alive?: boolean; // 活的：AI 光标在碎片之间移动，碎片一张张被打钩
}> = ({ t, T, count = 12, avoid = [], seed = 1, accent = LC.ice, out, area = { x: 30, y: 60, w: 1860, h: 960 }, opacity = 1, size = 1, alive = false }) => {
  if (t < -0.01) return null;
  const leave = out !== undefined ? outCubic((t - out) / 0.5) : 0;
  const kinds: Frag[] = ['term', 'doc', 'chart', 'file', 'term', 'file'];
  const items: React.ReactNode[] = [];
  let tries = 0;
  const placed: Rect[] = [];
  for (let i = 0; items.length < count && tries < count * 30; tries++) {
    const s = seed * 97 + tries * 13.7;
    const kind = kinds[Math.floor(rnd(s) * kinds.length)]!;
    const w = (kind === 'file' ? 200 : 200 + rnd(s + 1) * 120) * size;
    const h = kind === 'file' ? 50 * size : w * 0.62;
    const x = area.x + rnd(s + 2) * (area.w - w), y = area.y + rnd(s + 3) * (area.h - h);
    const r = { x, y, w, h };
    const hit = (a: Rect, b: Rect, pad: number) => a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
    if (avoid.some((a) => hit(r, a, 20)) || placed.some((p) => hit(r, p, 18))) continue;
    placed.push(r);
    const depth = rnd(s + 4); // 0 远 – 1 近
    const at = 0.06 * i + rnd(s + 5) * 0.3;
    const a = outBack((t - at) / 0.5, 1.1);
    const dx = Math.sin(T * (0.25 + depth * 0.2) + i) * (4 + depth * 6), dy = Math.cos(T * (0.2 + depth * 0.15) + i * 2) * (3 + depth * 5);
    items.push(
      <div key={i} style={{ position: 'absolute', left: x + dx, top: y + dy + (1 - cl(a)) * 40, transform: `scale(${(0.82 + depth * 0.25) * Math.max(0.6, a)}) rotate(${(rnd(s + 6) - 0.5) * 8}deg)`,
        opacity: cl((t - at) / 0.3) * (0.5 + depth * 0.45) * (1 - leave) * opacity, filter: `blur(${(1 - depth) * 2.5}px)`, boxShadow: '0 20px 50px rgba(0,0,0,0.45)', borderRadius: 14 }}>
        <FragBody kind={kind} w={kind === 'file' ? w : w} seed={s} accent={accent} />
        {alive && t > checkAt(i) ? (
          <div style={{ position: 'absolute', right: -14, top: -14, width: 44, height: 44, borderRadius: 22, background: LC.gold, color: LC.dark, fontSize: 28, fontWeight: 900,
            display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${outBack((t - checkAt(i)) / 0.3, 2)})`, boxShadow: '0 6px 16px rgba(0,0,0,0.4)' }}>✓</div>
        ) : null}
      </div>,
    );
    i++;
  }
  // AI 光标：每个光标在几块碎片之间来回移动，到一块就"点"一下（那块打钩）
  const cursors = alive ? [0, 1, 2].map((c) => {
    const n = placed.length;
    if (n < 2) return null;
    const seg = 1.1, ph = t - 0.8 - c * 0.37;
    if (ph < 0) return null;
    const k = Math.floor(ph / seg), f = (ph % seg) / seg;
    const A = placed[(k * 3 + c) % n]!, B = placed[((k + 1) * 3 + c) % n]!;
    const e = outCubic(cl(f / 0.7));
    const x = lerpN(A.x + A.w * 0.7, B.x + B.w * 0.7, e), y = lerpN(A.y + A.h * 0.6, B.y + B.h * 0.6, e);
    const press = f > 0.72 && f < 0.85 ? 0.82 : 1;
    return (
      <div key={'c' + c} style={{ position: 'absolute', left: x, top: y, opacity: (1 - leave) * opacity, transform: `scale(${press})` }}>
        <svg width={34} height={40} viewBox="0 0 34 40"><path d="M2 2 L2 32 L10 25 L16 38 L22 35 L16 23 L28 23 Z" fill="#fff" stroke="#0A0B0E" strokeWidth={2.5} strokeLinejoin="round" /></svg>
        <span style={{ position: 'absolute', left: 26, top: 30, padding: '2px 8px', borderRadius: 6, background: LC.gold, color: LC.dark, fontFamily: FONT('code'), fontSize: 14, fontWeight: 700 }}>AI</span>
      </div>
    );
  }) : null;
  return <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{items}{cursors}</div>;
};

// ── 状态胶囊 ──
export const Chip: React.FC<{ t: number; T?: number; text: string; dot?: string; progress?: number; progAt?: number; progDur?: number; dark?: boolean }> = ({ t, T = 0, text, dot = LC.green, progress, progAt = 0.4, progDur = 1.6, dark = true }) => {
  if (t < -0.01) return null;
  const a = outBack(t / 0.4, 1.4);
  const p = progress !== undefined ? progress * outCubic((t - progAt) / progDur) : 0;
  const blink = 0.55 + 0.45 * Math.abs(Math.sin(T * 3));
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, padding: '10px 18px', borderRadius: 999, background: dark ? 'rgba(22,24,28,0.92)' : LC.light,
      border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 12px 30px rgba(0,0,0,0.45)', transform: `scale(${a}) translateY(${Math.sin(T * 1.2 + 1) * 3}px)`, transformOrigin: 'left center', opacity: cl(t / 0.15) }}>
      <div style={{ width: 12, height: 12, borderRadius: 6, background: dot, opacity: blink, boxShadow: `0 0 10px ${dot}` }} />
      <span style={{ fontFamily: FONT('info'), fontWeight: 700, fontSize: 24, color: dark ? LC.ink : LC.dark }}>{text}</span>
      {progress !== undefined ? (
        <>
          <div style={{ width: 120, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><div style={{ width: `${p}%`, height: '100%', background: dot }} /></div>
          <span style={{ fontFamily: FONT('code'), fontSize: 20, color: LC.sub, width: 56 }}>{Math.round(p)}%</span>
        </>
      ) : null}
    </div>
  );
};

// ── 斜贴标签 ──
export const Tag: React.FC<{ t: number; T?: number; text: string; color?: string; ink?: string; tilt?: number; size?: number }> = ({ t, T = 0, text, color = LC.gold, ink = LC.dark, tilt = -6, size = 30 }) => {
  if (t < -0.01) return null;
  const a = outBack(t / 0.35, 2.2);
  return (
    <div style={{ display: 'inline-block', padding: `${size * 0.22}px ${size * 0.5}px`, background: color, color: ink, fontFamily: FONT('title'), fontSize: size, borderRadius: 6,
      boxShadow: '0 10px 24px rgba(0,0,0,0.45)', transform: `rotate(${tilt + Math.sin(T * 1.1) * 0.8}deg) scale(${a})`, opacity: cl(t / 0.12), whiteSpace: 'nowrap' }}>{text}</div>
  );
};

// ── 小列表：rows = [文字, 出现秒, 打勾秒?, 颜色?] ──
export const MiniList: React.FC<{ t: number; T?: number; title?: string; rows: [string, number, number?, string?][]; w?: number }> = ({ t, T = 0, title, rows, w = 300 }) => {
  if (t < -0.01) return null;
  return (
    <div style={{ width: w, padding: '16px 18px', borderRadius: 18, background: 'rgba(22,24,28,0.9)', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
      transform: `translateY(${(1 - outBack(t / 0.45)) * 30 + Math.sin(T * 1.1 + 2) * 3}px)`, opacity: cl(t / 0.2) }}>
      {title ? <div style={{ fontFamily: FONT('code'), fontSize: 16, color: LC.sub, marginBottom: 6, letterSpacing: 1 }}>{title}</div> : null}
      {rows.map(([txt, at, done, c], i) => {
        const a = outBack((t - at) / 0.35);
        if (t < at) return null;
        const ok = done !== undefined && t >= done;
        const ck = outBack((t - (done ?? 99)) / 0.3, 2);
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none', transform: `translateX(${(1 - a) * 20}px)`, opacity: cl((t - at) / 0.2) }}>
            <div style={{ width: 22, height: 22, borderRadius: 6, background: c ?? LC.ice, opacity: 0.9 }} />
            <span style={{ flex: 1, fontFamily: FONT('info'), fontWeight: 700, fontSize: 22, color: LC.ink }}>{txt}</span>
            {ok ? <span style={{ color: LC.green, fontSize: 24, fontWeight: 700, transform: `scale(${ck})`, display: 'inline-block' }}>✓</span> : null}
          </div>
        );
      })}
    </div>
  );
};

// ── 累积容器：items = [出现秒, x, y, 渲染函数(t)]，clearAt 一起退场（往各自方向散开一点 + 淡出）──
export type AccItem = [number, number, number, (t: number) => React.ReactNode];
export const Accum: React.FC<{ t: number; items: AccItem[]; clearAt: number }> = ({ t, items, clearAt }) => {
  if (t < -0.01 || t > clearAt + 0.6) return null;
  const k = outCubic((t - clearAt) / 0.45);
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {items.map(([at, x, y, render], i) => (
        t < at ? null : (
          <div key={i} style={{ position: 'absolute', left: x + (x - 960) * 0.08 * k, top: y + (y - 540) * 0.08 * k, opacity: 1 - k, filter: k > 0 ? `blur(${k * 6}px)` : undefined }}>
            {render(t - at)}
          </div>
        )
      ))}
    </div>
  );
};
