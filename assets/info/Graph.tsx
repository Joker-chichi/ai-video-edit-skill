// 关系类版式：思维导图 MindMap、节点网络 Network、树状层级 Tree
import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, DEF_H, DEF_W, Draw, ItemShell, Txt, beatOf, clamp, focusOf, glass, lerp, rgb } from './Info';

type P2 = [number, number];
const bez = (a: P2, c1: P2, c2: P2, d: P2, n = 22): P2[] => Array.from({ length: n }, (_, k) => {
  const t = k / (n - 1), u = 1 - t;
  return [u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * d[1]];
});

// ── 思维导图：中心词先弹出，分支一条条弯着长出去（左右交替），分支到了才出标签，子项再从标签后面冒出来 ──
export type Branch = { t: string; kids?: string[]; color?: string };
export const MindMap: React.FC<Base & { center: string; branches: Branch[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.branches.length, acc = b.accent ?? K.acc;
  const cx = W / 2, cy = H / 2, cAt = b.at - 16;
  const right = b.branches.map((_, i) => i % 2 === 0);
  const nR = right.filter(Boolean).length, nL = n - nR;
  const pos = (i: number): P2 => {
    const r = right[i], k = Math.floor(i / 2), m = r ? nR : nL;
    const y = m === 1 ? cy : lerp(H * 0.14, H * 0.86, k / (m - 1));
    return [r ? cx + W * 0.2 : cx - W * 0.2, y];
  };
  const cp = prog(f, cAt, 14, EZ.snapSettle);
  return (
    <Board b={b}>
      {b.branches.map((br, i) => {
        const [ex, ey] = pos(i), r = right[i], c = br.color ?? acc;
        const sx = cx + (r ? 120 : -120);
        return <Draw key={'l' + i} pts={bez([sx, cy], [sx + (r ? 120 : -120), cy], [ex + (r ? -160 : 160), ey], [ex + (r ? -10 : 10), ey])} at={beatOf(b, i) - 12} dur={12} accent={c} width={3} w={W} h={H} opacity={0.6} />;
      })}
      {f >= cAt && (
        <div style={{ position: 'absolute', left: cx - 150, top: cy - 60, width: 300, height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${cp})`, opacity: clamp((f - cAt) / 4),
          ...glass({ hot: true, f, since: cAt + 4, accent: acc, radius: 60, tint: 0.08 }) }}>
          <Txt role="title" size={46} align="center" color="#fff">{b.center}</Txt>
        </div>
      )}
      {b.branches.map((br, i) => {
        const [ex, ey] = pos(i), r = right[i], c = br.color ?? acc, at = beatOf(b, i);
        const fo = focusOf(b, f, i);
        const bw = 240;
        return (
          <ItemShell key={i} b={b} i={i} glow={c} loose card={34} style={{ left: r ? ex : ex - bw, top: ey - 34, width: bw, height: 68 }} from={{ x: r ? -20 : 20, scale: 0.85, blur: 4 }}>
            <div style={{ ...glass({ hot: fo.hot, f, since: fo.since, accent: c, radius: 34 }), height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderColor: `rgba(${rgb(c)},0.5)` }}>
              <Txt role="title" size={34} align="center" color={fo.hot ? '#fff' : '#E0E3E8'}>{br.t}</Txt>
            </div>
            {br.kids?.map((k, j) => {
              const ka = at + 8 + j * 4, kn = br.kids!.length;
              const ky = 34 + (j - (kn - 1) / 2) * 50;
              return (
                <div key={j} style={{ position: 'absolute', top: ky - 20, left: r ? bw + 22 : undefined, right: r ? undefined : bw + 22, display: 'flex', alignItems: 'center', gap: 12, flexDirection: r ? 'row' : 'row-reverse', whiteSpace: 'nowrap',
                  opacity: clamp((f - ka) / 5), transform: `translateX(${(1 - prog(f, ka, 10)) * (r ? -16 : 16)}px)` }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: c, boxShadow: `0 0 8px ${c}` }} />
                  <Txt size={28} weight={500} color="#B9BEC6">{k}</Txt>
                </div>
              );
            })}
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 节点网络：节点按口播弹出，两端都到了连线才描出来，之后数据包沿线流动；焦点节点外面扩散光圈 ──
export type GNode = { t: string; x: number; y: number; icon?: string; color?: string; big?: boolean };
export const Network: React.FC<Base & { nodes: GNode[]; edges: [number, number][] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, acc = b.accent ?? K.acc;
  const P = (n: GNode): P2 => [60 + n.x * (W - 120), 50 + n.y * (H - 140)];
  return (
    <Board b={b}>
      {b.edges.map(([a, c], k) => {
        const pa = P(b.nodes[a]), pc = P(b.nodes[c]);
        const at = Math.max(beatOf(b, a), beatOf(b, c)) + 4;
        const ra = b.nodes[a].big ? 70 : 52, rc = b.nodes[c].big ? 70 : 52;
        const L = Math.hypot(pc[0] - pa[0], pc[1] - pa[1]);
        const ux = (pc[0] - pa[0]) / L, uy = (pc[1] - pa[1]) / L;
        return <Draw key={k} pts={[[pa[0] + ux * ra, pa[1] + uy * ra], [pc[0] - ux * rc, pc[1] - uy * rc]]} at={at} dur={12} accent={b.nodes[a].color ?? acc} width={2.5} w={W} h={H} flow opacity={0.45} />;
      })}
      {b.nodes.map((n, i) => {
        const [x, y] = P(n), r = n.big ? 70 : 52, c = n.color ?? acc, at = beatOf(b, i);
        const fo = focusOf(b, f, i);
        const sp = prog(f, at, 12, EZ.snapSettle);
        return (
          <ItemShell key={i} b={b} i={i} glow={c} loose style={{ left: x - r, top: y - r, width: r * 2, height: r * 2 }} from={{ scale: 0.4, blur: 4 }}>
            {fo.hot && [0, 1].map((k) => {
              const ph = (((f - fo.since) / 40 + k * 0.5) % 1);
              return <div key={k} style={{ position: 'absolute', inset: -ph * 60, borderRadius: '50%', border: `2px solid rgba(${rgb(c)},${(1 - ph) * 0.6})` }} />;
            })}
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', ...glass({ hot: fo.hot || !!n.big, f, since: fo.since, accent: c, radius: 999 }), display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${0.6 + 0.4 * sp})` }}>
              {n.icon ? <Img src={staticFile(n.icon)} style={{ width: r * 0.95, height: r * 0.95, objectFit: 'contain' }} /> : <div style={{ width: r * 0.36, height: r * 0.36, borderRadius: '50%', background: c, boxShadow: `0 0 16px ${c}` }} />}
            </div>
            <div style={{ position: 'absolute', left: -150, width: r * 2 + 300, top: r * 2 + 12, opacity: clamp((f - at - 5) / 6) }}>
              <Txt role="title" size={n.big ? 36 : 30} align="center" color={fo.hot ? '#fff' : '#D5D9DF'} style={{ whiteSpace: 'nowrap' }}>{n.t}</Txt>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 树状层级：根节点在上，折线一根根往下长到子节点，子节点从线头"挂"出来（从上往下翻开），孙项竖排在下面 ──
export type TNode = { t: string; sub?: string; kids?: string[]; color?: string };
export const Tree: React.FC<Base & { root: string; kids: TNode[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.kids.length, acc = b.accent ?? K.acc;
  const rAt = b.at - 18, rw = 340, rh = 96;
  const cw = Math.min(300, (W - 40 * (n - 1)) / n), ch = 110;
  const ky = 260, my = rh + (ky - rh) / 2;
  const kx = (i: number) => (n === 1 ? W / 2 : lerp(cw / 2, W - cw / 2, i / (n - 1)));
  return (
    <Board b={b}>
      {f >= rAt && (
        <div style={{ position: 'absolute', left: W / 2 - rw / 2, top: 0, width: rw, height: rh, ...glass({ hot: true, f, since: rAt + 6, accent: acc, radius: 24, tint: 0.06 }), display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: clamp((f - rAt) / 5), transform: `translateY(${(1 - prog(f, rAt, 14, EZ.snapSettle)) * -40}px)` }}>
          <Txt role="title" size={44} align="center" color="#fff">{b.root}</Txt>
        </div>
      )}
      {b.kids.map((k, i) => {
        const x = kx(i), c = k.color ?? acc;
        return <Draw key={'e' + i} pts={[[W / 2, rh + 4], [W / 2, my], [x, my], [x, ky - 6]]} at={beatOf(b, i) - 12} dur={12} accent={c} width={2.5} w={W} h={H} opacity={0.5} />;
      })}
      {b.kids.map((k, i) => {
        const x = kx(i), c = k.color ?? acc, at = beatOf(b, i);
        const fo = focusOf(b, f, i);
        const flip = prog(f, at, 12, EZ.snapSettle);
        return (
          <ItemShell key={i} b={b} i={i} glow={c} card={22} style={{ left: x - cw / 2, top: ky, width: cw, height: ch + (k.kids?.length ?? 0) * 52 + 20 }} from={{ y: 0, blur: 3 }}>
            <div style={{ ...glass({ hot: fo.hot, f, since: fo.since, accent: c, radius: 22 }), height: ch, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
              transform: `perspective(900px) rotateX(${(1 - flip) * -80}deg)`, transformOrigin: 'top' }}>
              <Txt role="title" size={36} align="center" color={fo.hot ? '#fff' : '#E0E3E8'}>{k.t}</Txt>
              {k.sub && <Txt size={24} weight={500} align="center" color={K.sub}>{k.sub}</Txt>}
            </div>
            {k.kids && <Draw pts={[[34, ch + 6], [34, ch + 6 + k.kids.length * 52 - 26]]} at={at + 8} dur={4 * k.kids.length + 6} accent={c} width={2} w={cw} h={ch + k.kids.length * 52 + 20} opacity={0.35} />}
            {k.kids?.map((g, j) => {
              const ga = at + 10 + j * 4;
              return (
                <div key={j} style={{ position: 'absolute', left: 52, top: ch + 18 + j * 52, display: 'flex', alignItems: 'center', gap: 10, opacity: clamp((f - ga) / 5), transform: `translateX(${(1 - prog(f, ga, 10)) * -14}px)`, whiteSpace: 'nowrap' }}>
                  <Txt size={28} weight={500} color={fo.hot ? '#E0E3E8' : '#A9AEB6'}>{g}</Txt>
                </div>
              );
            })}
            {fo.hot && <div style={{ position: 'absolute', left: cw / 2 - 5, top: -5, width: 10, height: 10, borderRadius: '50%', background: c, boxShadow: `0 0 ${12 + 20 * glowAt(f, fo.since)}px ${c}` }} />}
          </ItemShell>
        );
      })}
    </Board>
  );
};
