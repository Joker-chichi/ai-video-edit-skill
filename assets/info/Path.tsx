// 路径类版式：同心圈 Nested、旅程路线 Journey、甘特图 Gantt
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, Chip, DEF_H, DEF_W, Item, ItemShell, Txt, beatOf, clamp, focusOf, glass, lerp, rgb } from './Info';

// ── 同心圈：从外往里一圈圈描出来（AI ⊃ 机器学习 ⊃ 深度学习 ⊃ 大模型）；名字写在圈顶，最里面实心发光 ──
// rings 从最外圈往里写
export const Nested: React.FC<Base & { rings: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.rings.length, acc = b.accent ?? K.acc;
  const R = Math.min(H / 2 - 10, W / 2 - 10), cx = W / 2, cy = H / 2 + 10;
  return (
    <Board b={b}>
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        {b.rings.map((rg, i) => {
          const r = R * (1 - i / (n + 0.4)), at = beatOf(b, i), c = rg.color ?? acc, a = rgb(c);
          const fo = focusOf(b, f, i);
          const p = prog(f, at - 8, 16, EZ.inOut);
          if (f < at - 8) return null;
          const inner = i === n - 1;
          return (
            <g key={i} opacity={1 - 0.5 * fo.dim}>
              <circle cx={cx} cy={cy} r={r} fill={`rgba(${a},${(inner ? 0.22 : 0.04 + 0.03 * i) * p + 0.12 * fo.heat})`} />
              <circle cx={cx} cy={cy} r={r} fill="none" stroke={`rgba(${a},${0.5 + 0.4 * fo.heat})`} strokeWidth={2 + 1.5 * fo.heat} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p}
                transform={`rotate(-90 ${cx} ${cy})`} style={{ filter: fo.hot ? `drop-shadow(0 0 ${12 + 24 * glowAt(f, fo.since)}px rgba(${a},0.7))` : undefined }} />
            </g>
          );
        })}
      </svg>
      {b.rings.map((rg, i) => {
        const r = R * (1 - i / (n + 0.4)), c = rg.color ?? acc, inner = i === n - 1;
        const fo = focusOf(b, f, i);
        return (
          <ItemShell key={i} b={b} i={i} glow={false} style={{ left: cx - 260, top: inner ? cy - 30 : cy - r + 14, width: 520, height: 70 }} from={{ y: 14, blur: 4 }}>
            <Txt role="title" size={inner ? 46 : 34} align="center" color={fo.hot || inner ? '#fff' : c}>{rg.t}</Txt>
            {rg.sub && <Txt size={22} weight={500} align="center" color={K.sub}>{rg.sub}</Txt>}
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 旅程路线：一条 S 形路从左往右弯过去，亮点沿路走到每一站，走过的路变亮，站点插旗弹出 ──
export type Stop = { t: string; sub?: string; date?: string };
export const Journey: React.FC<Base & { stops: Stop[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.stops.length, acc = b.accent ?? K.acc, a = rgb(acc);
  const N = 120;
  const path = Array.from({ length: N }, (_, k) => { const t = k / (N - 1); return [lerp(60, W - 60, t), H * 0.55 + Math.sin(t * Math.PI * 2.2 + 0.4) * H * 0.22] as [number, number]; });
  const seg = path.slice(1).map((p, k) => Math.hypot(p[0] - path[k][0], p[1] - path[k][1]));
  const L = seg.reduce((s, v) => s + v, 0);
  const at_ = (u: number): [number, number] => { let s = u; for (let k = 0; k < seg.length; k++) { if (s <= seg[k]) { const q = s / (seg[k] || 1); return [lerp(path[k][0], path[k + 1][0], q), lerp(path[k][1], path[k + 1][1], q)]; } s -= seg[k]; } return path[N - 1]; };
  const uOf = (i: number) => L * (n === 1 ? 0.5 : 0.06 + 0.88 * (i / (n - 1)));
  let walk = 0;
  b.stops.forEach((_, i) => { const st = beatOf(b, i) - 14; if (f >= st) walk = lerp(i ? uOf(i - 1) : 0, uOf(i), prog(f, st, 14, EZ.inOut)); });
  const d = path.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const roadIn = prog(f, b.at - 28, 18, EZ.inOut);
  const me = at_(walk);
  return (
    <Board b={b}>
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <path d={d} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={18} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - roadIn} />
        <path d={d} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeDasharray="10 14" opacity={roadIn} />
        <path d={d} fill="none" stroke={acc} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${walk} ${L}`} style={{ filter: `drop-shadow(0 0 10px rgba(${a},0.7))` }} />
      </svg>
      {walk > 0 && <div style={{ position: 'absolute', left: me[0] - 12, top: me[1] - 12, width: 24, height: 24, borderRadius: '50%', background: '#fff', boxShadow: `0 0 0 6px rgba(${a},0.35), 0 0 24px ${acc}` }} />}
      {b.stops.map((s, i) => {
        const [x, y] = at_(uOf(i)), fo = focusOf(b, f, i), up = y < H * 0.55; // 标签放在弯道外侧，不压路
        return (
          <ItemShell key={i} b={b} i={i} glow={acc} card={18} style={{ left: x - 160, top: up ? y - 190 : y + 34, width: 320, height: 156, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: up ? 'flex-end' : 'flex-start', gap: 8 }} from={{ y: up ? 20 : -20, scale: 0.9, blur: 4 }}>
            {!up && <div style={{ width: 2, height: 22, background: `rgba(${a},0.6)` }} />}
            {s.date && <Chip accent={acc} size={22} solid={fo.hot}>{s.date}</Chip>}
            <div style={{ ...glass({ hot: fo.hot, f, since: fo.since, accent: acc, radius: 18 }), padding: '10px 22px', textAlign: 'center' }}>
              <Txt role="title" size={34} align="center" color={fo.hot ? '#fff' : '#E0E3E8'} style={{ whiteSpace: 'nowrap' }}>{s.t}</Txt>
              {s.sub && <Txt size={23} weight={500} align="center" color={K.sub} style={{ whiteSpace: 'nowrap' }}>{s.sub}</Txt>}
            </div>
            {up && <div style={{ width: 2, height: 22, background: `rgba(${a},0.6)` }} />}
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 甘特图：顶部时间刻度，每行任务条从起点长到终点；一根"今天"竖线从左扫过来停在 today ──
export type Task = { t: string; s: number; e: number; color?: string };
export const Gantt: React.FC<Base & { scale: string[]; tasks: Task[]; today?: number }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, nc = b.scale.length, nt = b.tasks.length, acc = b.accent ?? K.acc;
  const labW = Math.min(360, W * 0.26), gw = W - labW, uw = gw / nc;
  const hh = 70, rh = Math.min(96, (H - hh) / nt), top = (H - hh - rh * nt) / 2;
  const axisAt = b.at - 18;
  const xOf = (u: number) => labW + u * uw;
  return (
    <Board b={b}>
      {b.scale.map((s, k) => (
        <React.Fragment key={k}>
          <div style={{ position: 'absolute', left: xOf(k), top: top + hh - 4, width: 1, height: rh * nt + 8, background: 'rgba(255,255,255,0.06)', transform: `scaleY(${prog(f, axisAt + k * 2, 14)})`, transformOrigin: 'top' }} />
          <div style={{ position: 'absolute', left: xOf(k), width: uw, top, height: hh, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: clamp((f - axisAt - k * 2) / 6) }}>
            <Txt size={26} weight={700} color={K.sub} style={{ fontFamily: '"JetBrains Mono","Noto Sans SC",monospace' }}>{s}</Txt>
          </div>
        </React.Fragment>
      ))}
      {b.tasks.map((t, i) => {
        const at = beatOf(b, i), fo = focusOf(b, f, i), c = t.color ?? acc;
        const g = prog(f, at + 4, 16, EZ.softLand);
        const y = top + hh + i * rh;
        return (
          <ItemShell key={i} b={b} i={i} glow={c} still style={{ left: 0, top: y, width: W, height: rh }} from={{ x: -30, blur: 4 }}>
            <div style={{ position: 'absolute', left: 20, width: labW - 40, height: rh, display: 'flex', alignItems: 'center' }}>
              <Txt role="title" size={Math.min(36, rh * 0.4)} color={fo.hot ? '#fff' : '#D5D9DF'}>{t.t}</Txt>
            </div>
            <div style={{ position: 'absolute', left: xOf(t.s) + 6, top: rh * 0.22, height: rh * 0.56, width: Math.max(0, (t.e - t.s) * uw - 12) * g, borderRadius: rh * 0.28,
              background: `linear-gradient(90deg, rgba(${rgb(c)},0.85), rgba(${rgb(c)},0.45))`, boxShadow: `0 0 ${fo.hot ? 26 : 10}px rgba(${rgb(c)},${fo.hot ? 0.6 : 0.3})`, border: `1px solid rgba(255,255,255,0.18)` }} />
          </ItemShell>
        );
      })}
      {b.today !== undefined && (() => {
        const st = beatOf(b, nt - 1) + 14, p = prog(f, st, 22, EZ.inOut);
        if (f < st) return null;
        const x = xOf(lerp(0, b.today, p));
        return (
          <>
            <div style={{ position: 'absolute', left: x - 1, top: top + hh - 10, width: 2, height: rh * nt + 20, background: '#E5484D', boxShadow: '0 0 12px rgba(229,72,77,0.8)' }} />
            <div style={{ position: 'absolute', left: x - 50, width: 100, top: top + hh + rh * nt + 14, display: 'flex', justifyContent: 'center' }}><Chip accent="#E5484D" size={22} solid>今天</Chip></div>
          </>
        );
      })()}
    </Board>
  );
};
