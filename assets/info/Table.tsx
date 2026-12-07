// 表格类版式：优缺点 ProsCons、对比表 VsTable
import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, Chip, DEF_H, DEF_W, Draw, ItemShell, Tick, Txt, beatOf, clamp, focusOf, glass, lerp, rgb } from './Info';

const GREEN = '#5FB257', RED = '#E5484D', GOLD = '#E8B34A';

// ── 优缺点：中间一根竖线从上往下描出，优点从线往左滑出、缺点往右滑出（不装卡片）；最后底部出结论 ──
// beats 顺序：先 pros 再 cons，最后一个是结论
export const ProsCons: React.FC<Base & { pros: string[]; cons: string[]; verdict?: string; labels?: [string, string] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, cx = W / 2;
  const [lp, lc] = b.labels ?? ['优点', '缺点'];
  const rows = Math.max(b.pros.length, b.cons.length);
  const vh = b.verdict ? 120 : 0;
  const rh = Math.min(118, (H - 110 - vh - 20) / rows);
  const top = (H - (110 + rh * rows + vh)) / 2 + 90; // 整组垂直居中
  const spineEnd = top + rh * rows;
  const all = [...b.pros.map((t) => ({ t, side: 0 })), ...b.cons.map((t) => ({ t, side: 1 }))];
  const vAt = beatOf(b, all.length);
  return (
    <Board b={b}>
      <Draw pts={[[cx, top - 90], [cx, spineEnd]]} at={b.at - 16} dur={16} accent="#ffffff" width={2} w={W} h={H} opacity={0.18} />
      {[0, 1].map((k) => (
        <div key={k} style={{ position: 'absolute', top: top - 90, left: k ? cx + 50 : cx - 50 - 400, width: 400, display: 'flex', justifyContent: k ? 'flex-start' : 'flex-end', opacity: clamp((f - b.at + 10) / 6) }}>
          <Chip accent={k ? RED : GREEN} size={36}>{k ? `− ${lc}` : `+ ${lp}`}</Chip>
        </div>
      ))}
      {all.map((it, i) => {
        const row = it.side ? i - b.pros.length : i;
        const c = it.side ? RED : GREEN;
        const fo = focusOf(b, f, i);
        const y = top + row * rh;
        return (
          <ItemShell key={i} b={b} i={i} glow={c} style={{ left: it.side ? cx + 50 : 40, top: y, width: cx - 90, height: rh - 12 }} from={{ x: it.side ? -50 : 50, blur: 6 }}>
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', gap: 18, flexDirection: it.side ? 'row' : 'row-reverse' }}>
              <Tick at={beatOf(b, i) + 2} size={44} color={c} cross={!!it.side} />
              <Txt role="title" size={Math.min(50, rh * 0.44)} align={it.side ? 'left' : 'right'} color={fo.hot ? '#fff' : '#D5D9DF'}>{it.t}</Txt>
            </div>
          </ItemShell>
        );
      })}
      {b.verdict && f >= vAt && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: spineEnd + 30, display: 'flex', justifyContent: 'center', opacity: clamp((f - vAt) / 5), transform: `translateY(${(1 - prog(f, vAt, 12, EZ.snapSettle)) * 30}px)` }}>
          <div style={{ ...glass({ hot: true, f, since: vAt, accent: b.accent ?? GOLD, radius: 999 }), padding: '16px 44px' }}>
            <Txt role="title" size={46} color="#fff">{b.verdict}</Txt>
          </div>
        </div>
      )}
    </Board>
  );
};

// ── 对比表：表头是几个产品（可带官方图标），一行一个功能，讲到哪行哪行出来，格子里一笔勾/叉；赢家那列有竖向光带 ──
export type Col = { t: string; icon?: string; color?: string; hot?: boolean };
export type TRow = { t: string; cells: (boolean | string)[] };
export const VsTable: React.FC<Base & { cols: Col[]; rows: TRow[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, nc = b.cols.length, nr = b.rows.length;
  const labW = Math.min(420, W * 0.32), cw = (W - labW) / nc;
  const hh = 160, rh = Math.min(116, (H - hh) / nr);
  const tH = hh + rh * nr, top = (H - tH) / 2;
  const headAt = b.at - 16;
  return (
    <Board b={b}>
      {b.cols.map((c, j) => {
        const acc = c.color ?? K.acc;
        const x = labW + j * cw;
        const hp = prog(f, headAt + j * 3, 12, EZ.snapSettle);
        return (
          <React.Fragment key={j}>
            {c.hot && (
              <div style={{ position: 'absolute', left: x + 8, top: top - 10, width: cw - 16, height: tH + 20, borderRadius: 26, ...glass({ hot: true, f, since: headAt + 20, accent: acc, radius: 26 }),
                transform: `scaleY(${prog(f, headAt + 8, 18, EZ.softLand)})`, transformOrigin: 'top' }} />
            )}
            <div style={{ position: 'absolute', left: x, top, width: cw, height: hh, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
              opacity: clamp((f - headAt - j * 3) / 5), transform: `translateY(${(1 - hp) * -24}px)` }}>
              {c.icon && <Img src={staticFile(c.icon)} style={{ width: 70, height: 70, objectFit: 'contain' }} />}
              <Txt role="title" size={44} align="center" color={c.hot ? acc : K.ink}>{c.t}</Txt>
            </div>
          </React.Fragment>
        );
      })}
      {b.rows.map((r, i) => {
        const at = beatOf(b, i), fo = focusOf(b, f, i);
        const y = top + hh + i * rh;
        return (
          <ItemShell key={i} b={b} i={i} glow={false} still style={{ left: 0, top: y, width: W, height: rh }} from={{ y: 20, blur: 5 }}>
            <div style={{ position: 'absolute', left: 20, right: 20, top: 0, height: 1, background: 'rgba(255,255,255,0.07)', transform: `scaleX(${prog(f, at, 14)})`, transformOrigin: 'left' }} />
            <div style={{ position: 'absolute', left: 30, top: 0, width: labW - 40, height: rh, display: 'flex', alignItems: 'center' }}>
              <Txt role="title" size={Math.min(46, rh * 0.42)} color={fo.hot ? '#fff' : '#C9CDD3'}>{r.t}</Txt>
            </div>
            {r.cells.map((v, j) => {
              const ca = at + 4 + j * 3, c = b.cols[j];
              const acc = c?.color ?? K.acc;
              return (
                <div key={j} style={{ position: 'absolute', left: labW + j * cw, top: 0, width: cw, height: rh, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: f < ca ? 0 : 1 }}>
                  {typeof v === 'boolean'
                    ? <Tick at={ca} size={50} color={v ? (c?.hot ? acc : GREEN) : 'rgba(229,72,77,0.75)'} cross={!v} />
                    : <Txt role="title" size={Math.min(44, rh * 0.4)} align="center" color={c?.hot ? acc : K.ink} style={{ transform: `scale(${lerp(0.7, 1, prog(f, ca, 10, EZ.snapSettle))})`, textShadow: c?.hot ? `0 0 ${20 * glowAt(f, ca)}px rgba(${rgb(acc)},0.7)` : undefined }}>{v}</Txt>}
                </div>
              );
            })}
          </ItemShell>
        );
      })}
    </Board>
  );
};
