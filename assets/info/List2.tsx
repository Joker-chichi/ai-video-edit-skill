// 列表类版式（二）：清单 Checklist、大数字 KpiRow、光谱 Spectrum
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, Chip, DEF_H, DEF_W, Draw, Item, ItemShell, Tick, Txt, beatOf, clamp, countUp, focusOf, glass, lerp, rgb } from './Info';

// ── 清单：方框先错峰铺好，讲到哪项就一笔勾上、字从灰变亮；右上角进度数跟着涨，全勾完变实心 ──
export const Checklist: React.FC<Base & { items: Item[]; title?: string }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.items.length, acc = b.accent ?? '#5FB257';
  const rh = Math.min(104, (H - 90) / n);
  const top = (H - rh * n - 80) / 2 + 80;
  const appear = b.at - 14; // 方框比第一次打勾早约半秒铺好
  const done = b.items.filter((_, i) => f >= beatOf(b, i) + 4).length;
  const cw = Math.min(W, 1100), left = (W - cw) / 2;
  const shell: Base = { ...b, beats: b.items.map((_, k) => appear + k * 2) };
  return (
    <Board b={b}>
      <div style={{ position: 'absolute', left, top: top - 80, width: cw, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: clamp((f - appear) / 6) }}>
        <Txt role="title" size={40} color={K.sub}>{b.title ?? ''}</Txt>
        <Chip accent={acc} size={30} solid={done === n}>{done} / {n}</Chip>
      </div>
      {b.items.map((it, i) => {
        const at = beatOf(b, i), on = f >= at;
        const fo = focusOf(b, f, i);
        const lit = prog(f, at + 3, 8);
        return (
          <ItemShell key={i} b={shell} i={i} glow={acc} style={{ left, top: top + i * rh, width: cw, height: rh - 14 }} from={{ x: -30, blur: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 28, height: '100%', padding: '0 28px', borderRadius: 20, background: on ? `rgba(${rgb(acc)},${0.07 * (1 - prog(f, at + 20, 20))})` : 'transparent', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, border: `2px solid ${on ? acc : 'rgba(255,255,255,0.22)'}`, background: on ? `rgba(${rgb(acc)},${0.15 * lit})` : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: on ? `0 0 ${18 * glowAt(f, at)}px rgba(${rgb(acc)},0.6)` : undefined }}>
                <Tick at={at} size={32} color={acc} />
              </div>
              <Txt role="title" size={Math.min(42, rh * 0.42)} color={on ? `rgba(230,233,238,${0.45 + 0.55 * lit})` : '#5E636B'}>{it.t}</Txt>
              {it.sub && <Txt size={28} weight={500} color={K.sub} style={{ marginLeft: 'auto', opacity: lit }}>{it.sub}</Txt>}
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 大数字行：2–4 个数字各自从 0 涨上去，涨完底下一笔手绘线；数字之间细竖线。不用卡片 ──
export type Stat = { v: number; pre?: string; suf?: string; label: string; decimals?: number; sep?: boolean; color?: string };
export const KpiRow: React.FC<Base & { stats: Stat[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.stats.length;
  const narrow = W < 1000;
  const cw = narrow ? W : W / n, ch = narrow ? H / n : H;
  const big = narrow ? Math.min(120, ch * 0.5) : Math.min(170, cw * 0.34);
  const lw = Math.min(cw * 0.6, 300);
  return (
    <Board b={b}>
      {b.stats.map((s, i) => {
        const at = beatOf(b, i), fo = focusOf(b, f, i);
        const acc = s.color ?? b.accent ?? K.acc;
        const p = prog(f, at, 26, EZ.softLand);
        const x = narrow ? 0 : i * cw, y = narrow ? i * ch : 0;
        return (
          <React.Fragment key={i}>
            {i > 0 && !narrow && <Draw pts={[[x, H * 0.3], [x, H * 0.7]]} at={at - 4} dur={10} accent="#ffffff" width={1.5} w={W} h={H} opacity={0.12} />}
            <ItemShell b={b} i={i} hero glow={acc} style={{ left: x, top: y, width: cw, height: ch }} from={{ y: 40, blur: 8 }}>
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  {s.pre && <Txt role="title" size={big * 0.5} color={acc}>{s.pre}</Txt>}
                  <Txt role="title" size={big} color={fo.hot || !fo.any ? acc : K.ink} style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: -2, textShadow: `0 0 ${30 * glowAt(f, at + 22)}px rgba(${rgb(acc)},0.6), 0 2px 14px rgba(0,0,0,0.55)` }}>{countUp(s.v, p, s.decimals ?? 0, s.sep)}</Txt>
                  {s.suf && <Txt role="title" size={big * 0.42} color={acc}>{s.suf}</Txt>}
                </div>
                <svg width={lw} height={16} style={{ overflow: 'visible', margin: '6px 0 14px' }}>
                  <path d={`M4,10 Q${lw * 0.5},2 ${lw - 4},8`} fill="none" stroke={acc} strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - prog(f, at + 16, 12, EZ.inOut)} opacity={0.8} />
                </svg>
                <Txt size={34} weight={500} align="center" color={K.sub} w={cw - 60}>{s.label}</Txt>
              </div>
            </ItemShell>
          </React.Fragment>
        );
      })}
    </Board>
  );
};

// ── 光谱：渐变刻度从左往右描出，两端写极值；各项像图钉一样从上方落到自己的位置，标签上下错开 ──
export type SPt = { t: string; x: number; sub?: string; hot?: boolean };
const mix = (c0: string, c1: string, t: number) => {
  const a = rgb(c0).split(',').map(Number), b = rgb(c1).split(',').map(Number);
  return '#' + a.map((v, k) => Math.round(lerp(v, b[k], t)).toString(16).padStart(2, '0')).join('');
};
export const Spectrum: React.FC<Base & { ends: [string, string]; points: SPt[]; colors?: [string, string] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H;
  const [c0, c1] = b.colors ?? ['#5E8BC7', '#E5484D'];
  const y = H / 2, x0 = 250, x1 = W - 250, bar = b.at - 18; // 两端留位置写极值，避免和点的标签撞
  const grow = prog(f, bar, 16, EZ.inOut);
  return (
    <Board b={b}>
      <div style={{ position: 'absolute', left: x0, top: y - 7, width: (x1 - x0) * grow, height: 14, borderRadius: 7, background: `linear-gradient(90deg, ${c0}, ${c1})`, backgroundSize: `${x1 - x0}px 100%`, boxShadow: `0 0 24px rgba(${rgb(c0)},0.3)`, opacity: f < bar ? 0 : 1 }} />
      {[0, 1].map((k) => (
        <div key={k} style={{ position: 'absolute', left: k ? x1 + 30 : x0 - 230, top: y - 22, width: 200, opacity: clamp((f - bar - 8 - k * 6) / 6) }}>
          <Txt role="title" size={36} align={k ? 'left' : 'right'} color={k ? c1 : c0}>{b.ends[k]}</Txt>
        </div>
      ))}
      {b.points.map((p, i) => {
        const at = beatOf(b, i), fo = focusOf(b, f, i), hot = p.hot || fo.hot;
        const px = lerp(x0 + 20, x1 - 20, p.x), up = i % 2 === 0;
        const c = mix(c0, c1, p.x);
        const drop = prog(f, at, 10, EZ.gentleIn);
        if (f < at) return null;
        const stem = up ? 120 : 96;
        return (
          <ItemShell key={i} b={b} i={i} glow={c} style={{ left: px, top: y }} from={{ y: 0, blur: 0 }}>
            <div style={{ position: 'absolute', left: -1, top: up ? -stem : 18, width: 2, height: stem - 18, background: `rgba(255,255,255,${hot ? 0.5 : 0.22})`, transform: `scaleY(${drop})`, transformOrigin: up ? 'bottom' : 'top' }} />
            <div style={{ position: 'absolute', left: -13, top: -13 - (1 - drop) * 80, width: 26, height: 26, borderRadius: '50%', background: c, border: '3px solid #0A0B0E', boxShadow: `0 0 ${hot ? 24 : 10}px ${c}` }} />
            <div style={{ position: 'absolute', left: -220, width: 440, top: up ? -stem - 78 : stem + 4, display: 'flex', justifyContent: 'center', opacity: clamp((f - at - 6) / 6) }}>
              <div style={{ ...glass({ hot, f, since: fo.since, accent: c, radius: 16 }), padding: '8px 20px', textAlign: 'center' }}>
                <Txt role="title" size={34} align="center" color={hot ? '#fff' : '#D5D9DF'} style={{ whiteSpace: 'nowrap' }}>{p.t}</Txt>
                {p.sub && <Txt size={24} weight={500} align="center" color={K.sub} style={{ whiteSpace: 'nowrap' }}>{p.sub}</Txt>}
              </div>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};
