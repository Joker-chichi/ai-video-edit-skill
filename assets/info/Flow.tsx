// 流程类版式：流程 Flow、时间线 Timeline、循环 Cycle
import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, prog } from './Motion';
import { Base, Board, Chip, DEF_H, DEF_W, Draw, Item, ItemShell, Node, Txt, beatOf, focusOf, glass, lerp } from './Info';

const Card: React.FC<{ it: Item; hot: boolean; since: number; acc: string; w: number; h: number; f: number }> = ({ it, hot, since, acc, w, h, f }) => (
  <div style={{ ...glass({ hot, f, since, accent: it.color ?? acc }), width: w, height: h, boxSizing: 'border-box', padding: '20px 24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 10, textAlign: 'center' }}>
    {it.icon && <Img src={staticFile(it.icon)} style={{ width: 64, height: 64, objectFit: 'contain' }} />}
    <Txt role="title" size={Math.min(46, w / 6.5)} align="center" color={hot ? K.ink : '#D5D9DF'}>{it.t}</Txt>
    {it.sub && <Txt size={Math.min(28, w / 10)} weight={500} align="center" color={K.sub}>{it.sub}</Txt>}
  </div>
);

// ── 流程：线先描到下一格，下一格才出现（因果）；全部连上后粒子沿线流动 ──
export const Flow: React.FC<Base & { steps: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.steps.length, acc = b.accent ?? K.acc;
  const vertical = W < 1000;
  const gap = vertical ? 46 : 70;
  const cw = vertical ? Math.min(W, 560) : (W - gap * (n - 1)) / n;
  const chh = vertical ? (H - gap * (n - 1)) / n : Math.min(300, H * 0.42);
  const pos = (i: number) => (vertical ? { x: (W - cw) / 2, y: i * (chh + gap) } : { x: i * (cw + gap), y: (H - chh) / 2 });
  return (
    <Board b={b}>
      {b.steps.slice(1).map((_, k) => {
        const i = k + 1, a = pos(i - 1), c = pos(i);
        const pts: [number, number][] = vertical ? [[W / 2, a.y + chh + 6], [W / 2, c.y - 6]] : [[a.x + cw + 8, H / 2], [c.x - 8, H / 2]];
        return <Draw key={k} pts={pts} at={beatOf(b, i) - 12} dur={12} accent={acc} width={3} w={W} h={H} arrow flow />;
      })}
      {b.steps.map((it, i) => {
        const fo = focusOf(b, f, i), p = pos(i);
        return (
          <ItemShell key={i} b={b} i={i} loose card={26} style={{ left: p.x, top: p.y }} from={vertical ? { y: -26, blur: 6 } : { x: -40, blur: 6 }}>
            <Card it={it} hot={fo.hot} since={fo.since} acc={acc} w={cw} h={chh} f={f} />
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 时间线：主线跟着讲到的时间点往前长，节点亮起，上下错开放标签 ──
export type Ev = { date: string; t: string; sub?: string; hot?: boolean };
export const Timeline: React.FC<Base & { events: Ev[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.events.length, acc = b.accent ?? K.acc;
  const y0 = H / 2, x0 = 40, x1 = W - 40;
  const xs = b.events.map((_, i) => (n === 1 ? W / 2 : lerp(x0 + 80, x1 - 80, i / (n - 1))));
  // 主线长度：到达第 i 个点用前 10 帧
  let head = x0;
  b.events.forEach((_, i) => { const a = beatOf(b, i); const from = i ? xs[i - 1] : x0; head = f >= a - 10 ? lerp(from, xs[i], prog(f, a - 10, 10, EZ.inOut)) : head; });
  if (f >= beatOf(b, n - 1) + 4) head = lerp(xs[n - 1], x1, prog(f, beatOf(b, n - 1) + 4, 16, EZ.softLand));
  const lw = Math.min(330, (W - 80) / n - 20);
  return (
    <Board b={b}>
      {f >= b.at - 12 && (
        <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
          <line x1={x0} y1={y0} x2={x1} y2={y0} stroke="rgba(255,255,255,0.07)" strokeWidth={2} />
          <line x1={x0} y1={y0} x2={head} y2={y0} stroke={acc} strokeOpacity={0.75} strokeWidth={3} strokeLinecap="round" />
          <circle cx={head} cy={y0} r={6} fill={acc} style={{ filter: `drop-shadow(0 0 10px ${acc})` }} />
        </svg>
      )}
      {b.events.map((e, i) => {
        const fo = focusOf(b, f, i), hot = e.hot || fo.hot, up = i % 2 === 0;
        return (
          <React.Fragment key={i}>
            <Node x={xs[i]} y={y0} at={beatOf(b, i)} r={hot ? 14 : 10} accent={acc} hot={hot} />
            <ItemShell b={b} i={i} style={{ left: xs[i] - lw / 2, top: up ? y0 - 40 - 200 : y0 + 40, width: lw, height: 200, display: 'flex', flexDirection: 'column', justifyContent: up ? 'flex-end' : 'flex-start', alignItems: 'center', gap: 10 }} from={{ y: up ? 24 : -24, blur: 5 }}>
              {up && <Txt role="title" size={36} align="center" color={hot ? K.ink : '#D5D9DF'} w={lw}>{e.t}</Txt>}
              {up && e.sub && <Txt size={26} weight={500} align="center" color={K.sub} w={lw}>{e.sub}</Txt>}
              <Chip accent={acc} solid={hot}>{e.date}</Chip>
              {!up && <Txt role="title" size={36} align="center" color={hot ? K.ink : '#D5D9DF'} w={lw}>{e.t}</Txt>}
              {!up && e.sub && <Txt size={26} weight={500} align="center" color={K.sub} w={lw}>{e.sub}</Txt>}
            </ItemShell>
          </React.Fragment>
        );
      })}
    </Board>
  );
};

// ── 循环：节点排在椭圆上，弧线依次连上，最后一个亮点绕圈跑；中间写循环的名字 ──
export const Cycle: React.FC<Base & { steps: Item[]; center?: string }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.steps.length, acc = b.accent ?? K.acc;
  const cx = W / 2, cy = H / 2, rx = Math.min(W * 0.36, 560), ry = H * 0.37;
  const ang = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const P = (a: number): [number, number] => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  const arc = (i: number) => { // 第 i 个到第 i+1 个之间的弧（两端留出卡片位置）
    const a0 = ang(i) + 0.42, a1 = ang(i + 1) - 0.42;
    return Array.from({ length: 16 }, (_, k) => P(lerp(a0, a1, k / 15)));
  };
  const done = beatOf(b, n - 1) + 14;
  const runA = ang(0) + ((f - done) / 90) * Math.PI * 2; // 3 秒一圈
  const cw = Math.min(300, W * 0.2), chh = 120;
  return (
    <Board b={b}>
      {b.steps.map((_, i) => <Draw key={'a' + i} pts={arc(i)} at={i < n - 1 ? beatOf(b, i + 1) - 10 : done - 10} dur={10} accent={acc} width={2.5} w={W} h={H} arrow />)}
      {f >= done && (() => { const p = P(runA); return <div style={{ position: 'absolute', left: p[0] - 7, top: p[1] - 7, width: 14, height: 14, borderRadius: '50%', background: acc, boxShadow: `0 0 18px ${acc}` }} />; })()}
      {b.center && (
        <div style={{ position: 'absolute', left: cx - 260, top: cy - 40, width: 520, opacity: Math.min(1, Math.max(0, (f - done) / 8)), transform: `scale(${lerp(0.92, 1, prog(f, done, 14))})` }}>
          <Txt role="title" size={52} align="center" color={acc}>{b.center}</Txt>
        </div>
      )}
      {b.steps.map((it, i) => {
        const fo = focusOf(b, f, i), p = P(ang(i));
        return (
          <ItemShell key={i} b={b} i={i} loose card={26} style={{ left: p[0] - cw / 2, top: p[1] - chh / 2 }} from={{ scale: 0.8, blur: 6 }}>
            <Card it={it} hot={fo.hot} since={fo.since} acc={acc} w={cw} h={chh} f={f} />
          </ItemShell>
        );
      })}
    </Board>
  );
};
