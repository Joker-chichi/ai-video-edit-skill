// 空间类版式：3D 叠层 Stack、便当格 Bento
import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, DEF_H, DEF_W, Draw, Item, ItemShell, Txt, beatOf, clamp, focusOf, glass, lerp, rgb } from './Info';

// ── 3D 叠层：真 3D 的斜放平板，从底层往上一层层落下来叠好（技术栈、架构、分层）；讲到哪层哪层抬起来发光 ──
// layers 从最上层往下写
export const Stack: React.FC<Base & { layers: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.layers.length, acc = b.accent ?? K.acc;
  const narrow = W < 1000;
  const side = narrow ? 300 : 380; // 平板边长（旋转前）
  const projH = side * Math.SQRT2 * Math.cos((58 * Math.PI) / 180), projW = side * Math.SQRT2;
  const gap = Math.min(120, (H - projH - 20) / Math.max(1, n - 1));
  const cx = narrow ? projW / 2 + 10 : W * 0.32;
  const yOf = (i: number) => H - projH / 2 - 10 - (n - 1 - i) * gap; // 第 i 层平板中心
  return (
    <Board b={b}>
      {b.layers.map((L, i) => {
        const k = n - 1 - i; // 底层先落
        const at = b.beats?.[k] ?? b.at + k * 20;
        const c = L.color ?? acc, a = rgb(c);
        const fo = focusOf({ ...b, beats: undefined }, f, k);
        const heat = fo.heat;
        const fall = prog(f, at, 10, EZ.gentleIn);
        const land = f >= at + 10 ? 1 - 0.05 * Math.max(0, 1 - (f - at - 10) / 6) : 1;
        if (f < at) return null;
        const y = yOf(i) - (1 - fall) * 260 - 26 * heat;
        const op = clamp((f - at) / 4) * (1 - 0.45 * fo.dim);
        const plane = (dy: number, fill: string, border: string, shadow?: string) => (
          <div style={{ position: 'absolute', left: cx - side / 2, top: y - side / 2 + dy, width: side, height: side, borderRadius: 26, background: fill, border, boxShadow: shadow,
            transform: `rotateX(58deg) rotateZ(45deg) scale(${land})` }} />
        );
        const lx = cx + projW / 2 + 30, ly = y;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', inset: 0, opacity: op, zIndex: i === 0 ? 0 : undefined }}>
              {plane(14, `rgba(${a},0.10)`, `1px solid rgba(${a},0.25)`)}
              {plane(0, `linear-gradient(135deg, rgba(${a},${0.32 + 0.25 * heat}), rgba(${a},${0.08 + 0.1 * heat}) 70%), rgba(18,20,24,0.92)`, `1.5px solid rgba(${a},${0.55 + 0.4 * heat})`,
                `0 0 ${50 * heat + 30 * (fo.hot ? glowAt(f, fo.since) : 0)}px rgba(${a},${0.5 * heat}), inset 0 0 40px rgba(255,255,255,0.04)`)}
            </div>
            {!narrow && <Draw pts={[[cx + projW * 0.36, y], [lx + 40, y]]} at={at + 10} dur={8} accent={c} width={1.5} w={W} h={H} opacity={0.45} />}
            <div style={{ position: 'absolute', left: narrow ? cx + projW / 2 - 40 : lx + 56, top: ly - 36, width: W - (lx + 56), opacity: clamp((f - at - 12) / 6) * (1 - 0.5 * fo.dim), transform: `translateX(${(1 - prog(f, at + 12, 10)) * -16}px)` }}>
              <Txt role="title" size={40} color={fo.hot ? '#fff' : '#D5D9DF'}>{L.t}</Txt>
              {L.sub && <Txt size={26} weight={500} color={K.sub} style={{ marginTop: 4 }}>{L.sub}</Txt>}
            </div>
          </React.Fragment>
        );
      })}
    </Board>
  );
};

// ── 便当格：大小不一的格子拼成一面（一个主格放大数字），每格从离它最近的边滑进来；适合"一个产品的几个亮点" ──
export type Cell = Item & { c: number; r: number; cw?: number; rh?: number; hot?: boolean };
export const Bento: React.FC<Base & { cells: Cell[]; cols?: number; rows?: number }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, cols = b.cols ?? 4, rows = b.rows ?? 3, g = 20, acc = b.accent ?? K.acc;
  const uw = (W - g * (cols - 1)) / cols, uh = (H - g * (rows - 1)) / rows;
  return (
    <Board b={b}>
      {b.cells.map((cl, i) => {
        const fo = focusOf(b, f, i), hot = cl.hot || fo.hot, c = cl.color ?? acc;
        const x = cl.c * (uw + g), y = cl.r * (uh + g);
        const w = (cl.cw ?? 1) * uw + ((cl.cw ?? 1) - 1) * g, h = (cl.rh ?? 1) * uh + ((cl.rh ?? 1) - 1) * g;
        const mx = x + w / 2 - W / 2, my = y + h / 2 - H / 2;
        const from = Math.abs(mx / W) > Math.abs(my / H) ? { x: Math.sign(mx) * 60, blur: 6 } : { y: Math.sign(my || 1) * 50, blur: 6 };
        const big = cl.v ? Math.min(h * 0.42, w * 0.3, 150) : 0;
        const at = beatOf(b, i);
        return (
          <ItemShell key={i} b={b} i={i} hero={cl.hot} glow={c} card={28} style={{ left: x, top: y, width: w, height: h }} from={from}>
            <div style={{ ...glass({ hot, f, since: cl.hot ? at + 6 : fo.since, accent: c, radius: 28 }), width: '100%', height: '100%', boxSizing: 'border-box', padding: '28px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 8, overflow: 'hidden', position: 'relative' }}>
              {cl.icon && <Img src={staticFile(cl.icon)} style={{ position: 'absolute', ...((cl.cw ?? 1) > 1 ? { left: 30 } : { right: 26 }), top: 26, width: (cl.cw ?? 1) > 1 ? 64 : 48, height: (cl.cw ?? 1) > 1 ? 64 : 48, objectFit: 'contain' }} />}
              {cl.v && <Txt role="title" size={big} color={hot ? c : K.ink} style={{ letterSpacing: -2, lineHeight: 1, textShadow: hot ? `0 0 ${24 + 30 * glowAt(f, at + 8)}px rgba(${rgb(c)},0.55)` : undefined }}>{cl.v}</Txt>}
              <Txt role="title" size={Math.min(38, w / 9)} color={hot ? '#fff' : '#E0E3E8'}>{cl.t}</Txt>
              {cl.sub && <Txt size={Math.min(26, w / 13)} weight={500} color={K.sub}>{cl.sub}</Txt>}
              <div style={{ position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: '50%', background: `radial-gradient(closest-side, rgba(${rgb(c)},${hot ? 0.25 : 0.08}), transparent)`, transform: `translate(${lerp(30, 0, prog(f, at, 30))}px, 0)` }} />
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};
