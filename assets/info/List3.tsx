// 列表类版式（三）：大编号列表 NumList、左大右列 BigLeft
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, DEF_H, DEF_W, Draw, Item, ItemShell, Txt, beatOf, clamp, countUp, focusOf, lerp, rgb } from './Info';

// 编号滚出来：像老虎机一样从下往上滚到目标数字
const Roll: React.FC<{ n: number; at: number; size: number; color: string }> = ({ n, at, size, color }) => {
  const f = useCurrentFrame();
  const s = String(n).padStart(2, '0');
  return (
    <div style={{ display: 'flex', height: size * 1.05, overflow: 'hidden' }}>
      {s.split('').map((d, k) => {
        const p = prog(f, at + k * 3, 14, EZ.snapSettle);
        const target = Number(d) + 10; // 多滚一圈
        const pos = lerp(0, target, p);
        return (
          <div key={k} style={{ transform: `translateY(${-pos * size * 1.05}px)` }}>
            {Array.from({ length: 20 }, (_, j) => (
              <div key={j} style={{ height: size * 1.05, fontFamily: '"ShuHei","Noto Sans SC",sans-serif', fontSize: size, lineHeight: `${size * 1.05}px`, color, fontVariantNumeric: 'tabular-nums' }}>{j % 10}</div>
            ))}
          </div>
        );
      })}
    </div>
  );
};

// ── 大编号列表：01 02 03 编号滚出来，标题跟在后面；超过 4 项自动排两列 ──
export const NumList: React.FC<Base & { items: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.items.length, acc = b.accent ?? K.acc;
  const cols = n > 4 && W > 1000 ? 2 : 1, rows = Math.ceil(n / cols);
  const cw = W / cols, rh = Math.min(170, H / rows);
  const top = (H - rh * rows) / 2;
  const big = Math.min(110, rh * 0.7);
  return (
    <Board b={b}>
      {b.items.map((it, i) => {
        const c = Math.floor(i / rows), r = i % rows, at = beatOf(b, i), fo = focusOf(b, f, i);
        const col = it.color ?? acc;
        return (
          <ItemShell key={i} b={b} i={i} glow={col} style={{ left: c * cw + (c ? 40 : 0), top: top + r * rh, width: cw - 60, height: rh }} from={{ x: -30, blur: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 30, height: '100%' }}>
              <div style={{ textShadow: fo.hot ? `0 0 ${20 + 30 * glowAt(f, fo.since)}px rgba(${rgb(col)},0.7)` : undefined }}>
                <Roll n={i + 1} at={at} size={big} color={fo.hot || !fo.any ? col : '#4A4F57'} />
              </div>
              <div style={{ borderLeft: `2px solid rgba(${rgb(col)},0.35)`, paddingLeft: 26 }}>
                <Txt role="title" size={Math.min(48, rh * 0.32)} color={fo.hot ? '#fff' : '#E0E3E8'}>{it.t}</Txt>
                {it.sub && <Txt size={Math.min(28, rh * 0.2)} weight={500} color={K.sub} style={{ marginTop: 6, opacity: clamp((f - at - 8) / 6) }}>{it.sub}</Txt>}
              </div>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 左大右列：左边一个巨大的数字/词先涨出来（结论），右边几条理由逐条出现，用一根弧线把它们"拢"到大数字上 ──
export const BigLeft: React.FC<Base & { hero: { v: number | string; pre?: string; suf?: string; label: string; decimals?: number }; items: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.items.length, acc = b.accent ?? K.acc;
  const lw = W * 0.44, hAt = b.at - 24;
  const p = prog(f, hAt, 28, EZ.softLand);
  const big = Math.min(300, lw * 0.5);
  const rx = lw + 90, rh = Math.min(120, (H - 40) / n), top = (H - rh * n) / 2;
  const val = typeof b.hero.v === 'number' ? countUp(b.hero.v, p, b.hero.decimals ?? 0) : b.hero.v;
  return (
    <Board b={b}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: lw, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        opacity: clamp((f - hAt) / 5), transform: `scale(${lerp(0.9, 1, prog(f, hAt, 16, EZ.snapSettle))})` }}>
        <div style={{ display: 'flex', alignItems: 'baseline' }}>
          {b.hero.pre && <Txt role="title" size={big * 0.4} color={acc}>{b.hero.pre}</Txt>}
          <Txt role="title" size={big} color={acc} style={{ letterSpacing: -6, lineHeight: 1, textShadow: `0 0 ${40 + 40 * glowAt(f, hAt + 26)}px rgba(${rgb(acc)},0.5)` }}>{val}</Txt>
          {b.hero.suf && <Txt role="title" size={big * 0.36} color={acc}>{b.hero.suf}</Txt>}
        </div>
        <Txt size={38} weight={500} align="center" color={K.ink} style={{ marginTop: 10 }}>{b.hero.label}</Txt>
      </div>
      {b.items.map((it, i) => {
        const y = top + i * rh + rh / 2, at = beatOf(b, i), fo = focusOf(b, f, i);
        return (
          <React.Fragment key={i}>
            <Draw pts={Array.from({ length: 14 }, (_, k) => { const t = k / 13; return [lerp(lw - 10, rx - 16, t), lerp(H / 2, y, t * t * (3 - 2 * t))] as [number, number]; })} at={at - 8} dur={10} accent={acc} width={2} w={W} h={H} opacity={0.4} />
            <ItemShell key={i} b={b} i={i} glow={acc} style={{ left: rx, top: y - rh / 2, width: W - rx, height: rh }} from={{ x: -24, blur: 5 }}>
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <Txt role="title" size={Math.min(44, rh * 0.38)} color={fo.hot ? '#fff' : '#E0E3E8'}>{it.t}</Txt>
                {it.sub && <Txt size={26} weight={500} color={K.sub}>{it.sub}</Txt>}
              </div>
            </ItemShell>
          </React.Fragment>
        );
      })}
    </Board>
  );
};
