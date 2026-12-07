// 列表类版式：排名 Ranked
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, accelStaggerAt, prog } from './Motion';
import { Base, Board, DEF_H, DEF_W, ItemShell, Txt, focusOf, glass, rgb } from './Info';

const GOLD = '#E8B34A';

// ── 排名：一行一项，条形按数值长出来、数字跟着涨；默认第一名高亮。rows 从第一名往下写 ──
export type Row = { t: string; v: number; unit?: string; sub?: string; hot?: boolean; color?: string };
export const Ranked: React.FC<Base & { rows: Row[]; max?: number; decimals?: number }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.rows.length;
  const gap = 14, rh = Math.min(120, (H - gap * (n - 1)) / n);
  const max = b.max ?? Math.max(...b.rows.map((r) => r.v));
  const nameW = Math.min(380, W * 0.3), numW = 80, valW = 200;
  const barW = W - numW - nameW - valW - 40;
  // 没给 beats：从最后一名往上越来越快地出（发牌感），第一名压轴
  const beat = (i: number) => b.beats?.[i] ?? accelStaggerAt(n - 1 - i, b.at, 9, 0.8);
  const bb: Base = { ...b, beats: b.rows.map((_, i) => beat(i)) };
  return (
    <Board b={b}>
      {b.rows.map((r, i) => {
        const fo = focusOf(bb, f, i);
        const hot = r.hot ?? (i === 0 && !fo.any) ? true : fo.hot;
        const acc = hot ? (b.accent ?? GOLD) : (r.color ?? K.acc);
        const at = beat(i);
        const g = prog(f, at + 4, 18, EZ.softLand);
        const val = r.v * g;
        return (
          <ItemShell key={i} b={bb} i={i} card={22} style={{ left: 0, top: i * (rh + gap), width: W, height: rh }} from={{ x: -50, blur: 6 }} hero={i === 0}>
            <div style={{ ...glass({ hot, f, since: hot ? at + 4 : fo.since, accent: acc, radius: 22 }), position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 26px', gap: 20 }}>
              <Txt role="title" size={Math.min(52, rh * 0.5)} color={hot ? acc : '#5E636B'} w={numW - 20}>{i + 1}</Txt>
              <div style={{ width: nameW }}>
                <Txt role="title" size={Math.min(40, rh * 0.38)} color={hot ? K.ink : '#D5D9DF'}>{r.t}</Txt>
                {r.sub && rh > 90 && <Txt size={24} weight={500} color={K.sub}>{r.sub}</Txt>}
              </div>
              <div style={{ width: barW, height: 14, borderRadius: 7, background: 'rgba(255,255,255,0.05)', overflow: 'hidden' }}>
                <div style={{ width: `${(100 * val) / max}%`, height: '100%', borderRadius: 7, background: `linear-gradient(90deg, rgba(${rgb(acc)},0.45), ${acc})`, boxShadow: `0 0 14px rgba(${rgb(acc)},0.5)` }} />
              </div>
              <Txt role="title" size={Math.min(44, rh * 0.42)} color={hot ? acc : K.ink} w={valW} align="right">{val.toFixed(b.decimals ?? 0)}{r.unit ?? ''}</Txt>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};
