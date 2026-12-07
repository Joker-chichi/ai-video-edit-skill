// 对比类版式：档位对比 TierCompare、前后对比 BeforeAfter、四象限 Matrix
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, prog } from './Motion';
import { Base, Board, Chip, DEF_H, DEF_W, Draw, ItemShell, Node, Txt, beatOf, focusOf, glass, rgb } from './Info';

const GOLD = '#E8B34A';
const RED = '#E5484D';

// ── 档位对比：会员方案、模型档位。每档一列（窄幅时一档一行），每档的要点依次打勾 ──
export type Tier = { t: string; price?: string; items: string[]; hot?: boolean };
export const TierCompare: React.FC<Base & { tiers: Tier[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.tiers.length, gap = 26;
  const narrow = W < 1000;
  const cw = narrow ? W : (W - gap * (n - 1)) / n;
  // 卡片按内容定高（不撑满整块，避免下半截空着），整组垂直居中；最长那档决定高度
  const em = (s: string) => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 1 : 0.56), 0); // 估字宽：中文 1 字宽，英文数字约半个
  const lines = (t: Tier) => t.items.reduce((a, it) => a + Math.ceil((em(it) * 31) / (cw - 112)), 0);
  const fitH = 80 + 62 + (b.tiers.some((t) => t.price) ? 52 : 0) + 42 + Math.max(...b.tiers.map((t) => lines(t) * 38 + t.items.length * 28));
  const ch = narrow ? Math.min(170, (H - gap * (n - 1)) / n) : Math.min(H - 40, fitH);
  const top0 = narrow ? (H - (ch * n + gap * (n - 1))) / 2 : (H - ch) / 2;
  return (
    <Board b={b}>
      {b.tiers.map((tr, i) => {
        const acc = tr.hot ? (b.accent ?? GOLD) : K.acc;
        const fo = focusOf(b, f, i);
        const hot = tr.hot || fo.hot;
        const lift = tr.hot && !narrow ? 20 : 0; // 主推档高出一截
        const x = narrow ? 0 : i * (cw + gap), y = top0 + (narrow ? i * (ch + gap) : 0) - lift;
        const at = beatOf(b, i);
        return (
          <ItemShell key={i} b={b} i={i} hero={tr.hot} loose={!narrow} card={30} style={{ left: x, top: y, width: cw, height: ch + lift * 2 }} from={{ y: 50, blur: 6 }}>
            <div style={{ ...glass({ hot, f, since: tr.hot ? at + 6 : fo.since, accent: acc, radius: 30 }), width: '100%', height: '100%', boxSizing: 'border-box', padding: narrow ? '22px 30px' : '40px 34px', display: 'flex', flexDirection: narrow ? 'row' : 'column', gap: narrow ? 30 : 0, alignItems: narrow ? 'center' : 'stretch', overflow: 'hidden', position: 'relative' }}>
              <div style={{ minWidth: narrow ? 200 : undefined }}>
                <Txt role="title" size={narrow ? 46 : 50} color={hot ? acc : K.ink}>{tr.t}</Txt>
                {tr.price && <Txt role="title" size={narrow ? 30 : 38} color={hot ? K.ink : K.sub} style={{ marginTop: 6 }}>{tr.price}</Txt>}
              </div>
              {!narrow && <div style={{ height: 1.5, margin: '26px 0 14px', background: `linear-gradient(90deg, rgba(${rgb(acc)},0.6), transparent)`, transform: `scaleX(${prog(f, at + 6, 14, EZ.softLand)})`, transformOrigin: 'left' }} />}
              <div style={{ display: 'flex', flexDirection: narrow ? 'row' : 'column', flexWrap: 'wrap', gap: narrow ? '6px 26px' : 0 }}>
                {tr.items.map((it, k) => {
                  const ia = at + 10 + k * 4;
                  const p = prog(f, ia, 10, EZ.softLand);
                  return (
                    <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: narrow ? 0 : '14px 0', borderBottom: narrow || k === tr.items.length - 1 ? 'none' : '1px solid rgba(255,255,255,0.06)', opacity: f < ia ? 0 : Math.min(1, (f - ia) / 5), transform: `translateX(${(1 - p) * 18}px)` }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, background: hot ? acc : `rgba(${rgb(acc)},0.55)`, boxShadow: `0 0 8px rgba(${rgb(acc)},0.5)` }} />
                      <Txt size={narrow ? 32 : 31} color={hot ? K.ink : '#B9BEC6'} weight={500}>{it}</Txt>
                    </div>
                  );
                })}
              </div>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 前后对比：左边"以前"（压暗、偏红），一条带流动粒子的箭头把它变成右边"现在"（主色） ──
export type Side = { t: string; items: string[] };
export const BeforeAfter: React.FC<Base & { before: Side; after: Side; labels?: [string, string] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, mid = 150;
  const pw = (W - mid) / 2;
  const acc = b.accent ?? K.acc;
  const [la, lb] = b.labels ?? ['以前', '现在'];
  const afterAt = beatOf(b, 1);
  const ph = Math.min(H, 80 + 44 + 104 + Math.max(b.before.items.length, b.after.items.length) * 62); // 按内容定高
  const py = (H - ph) / 2;
  // 现在出来以后，以前自动压暗（除非调用方给了 focus）
  const bb: Base = { ...b, focus: b.focus ?? [[afterAt, 1]] };
  const panel = (s: Side, i: number, lab: string, c: string) => {
    const fo = focusOf(bb, f, i);
    const at = beatOf(b, i);
    return (
      <ItemShell b={bb} i={i} hero={i === 1} loose card={32} style={{ left: i ? pw + mid : 0, top: py, width: pw, height: ph }} from={{ x: i ? 60 : -60, blur: 6 }}>
        <div style={{ ...glass({ hot: i === 1, f, since: at + 4, accent: c, radius: 32 }), width: '100%', height: '100%', boxSizing: 'border-box', padding: '40px 44px', filter: i === 0 ? 'saturate(0.55)' : undefined }}>
          <Chip accent={c}>{lab}</Chip>
          <Txt role="title" size={50} style={{ margin: '26px 0 18px' }} color={i ? K.ink : '#C9CDD3'}>{s.t}</Txt>
          {s.items.map((it, k) => {
            const ia = at + 10 + k * 5;
            return (
              <div key={k} style={{ display: 'flex', gap: 16, alignItems: 'center', padding: '12px 0', opacity: f < ia ? 0 : Math.min(1, (f - ia) / 5), transform: `translateY(${(1 - prog(f, ia, 10)) * 14}px)` }}>
                <Txt size={30} color={c} style={{ width: 30 }}>{i ? '✓' : '×'}</Txt>
                <Txt size={32} weight={500} color={i ? K.ink : '#A9AEB6'} style={{ textDecoration: i === 0 && fo.dim > 0.5 ? 'line-through rgba(229,72,77,0.6)' : undefined }}>{it}</Txt>
              </div>
            );
          })}
        </div>
      </ItemShell>
    );
  };
  return (
    <Board b={b}>
      {panel(b.before, 0, la, RED)}
      <Draw pts={[[pw + 18, H / 2], [pw + mid - 18, H / 2]]} at={afterAt - 12} dur={12} accent={acc} width={4} w={W} h={H} arrow flow />
      {panel(b.after, 1, lb, acc)}
    </Board>
  );
};

// ── 四象限：两条轴从中心描出，点按口播落到坐标上 ──
export type Pt = { t: string; x: number; y: number; hot?: boolean; color?: string }; // x、y 取 0–1，(1,1) = 右上
export const Matrix: React.FC<Base & { xAxis: [string, string]; yAxis: [string, string]; points: Pt[]; quads?: [string, string, string, string] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, acc = b.accent ?? K.acc;
  const cx = W / 2, cy = H / 2, ax = b.at - 20; // 轴在第一个点之前 20 帧开始画
  const lab = (s: string, x: number, y: number, al: 'left' | 'right' | 'center', d: number) => (
    <div style={{ position: 'absolute', left: x, top: y, opacity: Math.min(1, Math.max(0, (f - ax - d) / 8)), transform: al === 'center' ? 'translateX(-50%)' : al === 'right' ? 'translateX(-100%)' : undefined }}>
      <Txt size={28} color={K.sub} weight={500}>{s}</Txt>
    </div>
  );
  return (
    <Board b={b}>
      {b.quads?.map((q, i) => (
        <div key={i} style={{ position: 'absolute', left: i % 2 ? cx + 30 : 30, top: i < 2 ? 24 : cy + 24, opacity: 0.55 * Math.min(1, Math.max(0, (f - ax - 14) / 10)) }}>
          <Txt role="title" size={34} color="#5E636B">{q}</Txt>
        </div>
      ))}
      <Draw pts={[[cx, cy], [W - 10, cy]]} at={ax} dur={14} accent={acc} width={2} w={W} h={H} arrow opacity={0.55} />
      <Draw pts={[[cx, cy], [10, cy]]} at={ax} dur={14} accent={acc} width={2} w={W} h={H} opacity={0.55} />
      <Draw pts={[[cx, cy], [cx, 10]]} at={ax + 3} dur={14} accent={acc} width={2} w={W} h={H} arrow opacity={0.55} />
      <Draw pts={[[cx, cy], [cx, H - 10]]} at={ax + 3} dur={14} accent={acc} width={2} w={W} h={H} opacity={0.55} />
      {lab(b.xAxis[0], 14, cy + 14, 'left', 12)}{lab(b.xAxis[1], W - 14, cy + 14, 'right', 12)}
      {lab(b.yAxis[1], cx + 18, 4, 'left', 15)}{lab(b.yAxis[0], cx + 18, H - 44, 'left', 15)}
      {b.points.map((p, i) => {
        const x = 40 + p.x * (W - 80), y = H - 40 - p.y * (H - 80);
        const fo = focusOf(b, f, i);
        const hot = p.hot || fo.hot;
        return (
          <ItemShell key={i} b={b} i={i} style={{ left: x, top: y }} from={{ y: -60, blur: 4 }}>
            <Node x={0} y={0} at={beatOf(b, i)} r={hot ? 14 : 11} accent={hot ? (b.accent ?? GOLD) : (p.color ?? acc)} hot={hot} />
            <div style={{ position: 'absolute', left: p.x > 0.75 ? undefined : 24, right: p.x > 0.75 ? 24 : undefined, top: -22, whiteSpace: 'nowrap' }}>
              <div style={{ ...glass({ hot, f, since: fo.since, accent: hot ? (b.accent ?? GOLD) : acc, radius: 16 }), padding: '8px 18px' }}>
                <Txt size={32} color={hot ? K.ink : '#C9CDD3'} style={{ whiteSpace: 'nowrap' }}>{p.t}</Txt>
              </div>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};
