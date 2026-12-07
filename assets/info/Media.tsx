// 素材类版式：截图标注 Callouts、通知堆叠 Notifs、评论墙 QuoteWall、图标墙 LogoWall、发牌 CardDeck
import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, accelStaggerAt, glowAt, prog } from './Motion';
import { Base, Board, Chip, DEF_H, DEF_W, Draw, Item, ItemShell, Txt, beatOf, clamp, focusOf, glass, lerp, rgb } from './Info';

// ── 截图标注：截图居中，讲到哪个点：点上起光圈 → 引线描到外面 → 标签弹出，截图同时轻推向这个点 ──
export type Callout = { t: string; x: number; y: number; side?: 'l' | 'r'; sub?: string };
export const Callouts: React.FC<Base & { src: string; ratio: number; callouts: Callout[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, acc = b.accent ?? K.acc, a = rgb(acc);
  const iw = Math.min(W * 0.56, H * b.ratio), ih = iw / b.ratio;
  const ix = (W - iw) / 2, iy = (H - ih) / 2;
  const imgAt = b.at - 20;
  // 镜头推向当前标注点（最多 6%）
  let zx = 0.5, zy = 0.5, z = 1;
  b.callouts.forEach((c, i) => { const p = prog(f, beatOf(b, i) - 6, 18, EZ.inOut); zx = lerp(zx, c.x, p); zy = lerp(zy, c.y, p); z = lerp(z, 1.06, p); });
  const pt = (c: Callout): [number, number] => [ix + iw * zx + (c.x - zx) * iw * z, iy + ih * zy + (c.y - zy) * ih * z];
  return (
    <Board b={b}>
      <div style={{ position: 'absolute', left: ix, top: iy, width: iw, height: ih, borderRadius: 18, overflow: 'hidden', border: '1.5px solid rgba(255,255,255,0.14)', boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
        opacity: clamp((f - imgAt) / 5), transform: `translateY(${(1 - prog(f, imgAt, 16, EZ.snapSettle)) * 40}px)` }}>
        <Img src={staticFile(b.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})`, transformOrigin: `${zx * 100}% ${zy * 100}%` }} />
      </div>
      {b.callouts.map((c, i) => {
        const at = beatOf(b, i), fo = focusOf(b, f, i);
        const [px, py] = pt(c);
        const side = c.side ?? (c.x < 0.5 ? 'l' : 'r');
        const lx = side === 'l' ? ix - 60 : ix + iw + 60;
        const ly = py;
        if (f < at - 4) return null;
        const ring = ((f - at) % 36) / 36;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: px - 16, top: py - 16, width: 32, height: 32, borderRadius: '50%', border: `3px solid ${acc}`, boxShadow: `0 0 16px rgba(${a},0.8)`, transform: `scale(${prog(f, at - 4, 8, EZ.snapSettle)})` }} />
            {fo.hot || !fo.any ? <div style={{ position: 'absolute', left: px - 16, top: py - 16, width: 32, height: 32, borderRadius: '50%', border: `2px solid rgba(${a},${1 - ring})`, transform: `scale(${1 + ring * 1.6})` }} /> : null}
            <Draw pts={[[px + (side === 'l' ? -18 : 18), py], [lx, ly]]} at={at} dur={8} accent={acc} width={2} w={W} h={H} opacity={0.7} />
            <ItemShell b={b} i={i} glow={acc} card={16} style={{ left: side === 'l' ? lx - 380 : lx + 10, top: ly - 34, width: 370, display: 'flex', justifyContent: side === 'l' ? 'flex-end' : 'flex-start' }} from={{ x: side === 'l' ? 20 : -20, blur: 4 }}>
              <div style={{ ...glass({ hot: fo.hot, f, since: fo.since, accent: acc, radius: 16 }), padding: '10px 20px' }}>
                <Txt role="title" size={34} color={fo.hot ? '#fff' : '#E0E3E8'} style={{ whiteSpace: 'nowrap' }}>{c.t}</Txt>
                {c.sub && <Txt size={24} weight={500} color={K.sub} style={{ whiteSpace: 'nowrap' }}>{c.sub}</Txt>}
              </div>
            </ItemShell>
          </React.Fragment>
        );
      })}
    </Board>
  );
};

// ── 通知堆叠：像手机通知一样从上面滑下来，新的压在最上面，旧的被往下挤（挤的动作带一点回弹） ──
export type Notif = { app: string; t: string; icon?: string; time?: string; color?: string };
export const Notifs: React.FC<Base & { items: Notif[]; max?: number }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.items.length, max = b.max ?? 5;
  const cw = Math.min(760, W), ch = 120, gap = 16, x = (W - cw) / 2;
  const top = (H - Math.min(n, max) * (ch + gap)) / 2;
  return (
    <Board b={b}>
      {b.items.map((it, i) => {
        const at = beatOf(b, i);
        if (f < at) return null;
        // 被后来的挤下去几格（每次挤用 12 帧 snapSettle）
        let slot = 0;
        for (let j = i + 1; j < n; j++) slot += prog(f, beatOf(b, j), 12, EZ.snapSettle);
        const y = top + slot * (ch + gap);
        const gone = clamp(slot - (max - 1));
        const c = it.color ?? b.accent ?? K.acc;
        const fo = focusOf(b, f, i);
        return (
          <ItemShell key={i} b={b} i={i} glow={c} card={28} still style={{ left: x, top: y, width: cw, height: ch }} from={{ y: -90, scale: 0.96, blur: 6 }}>
            <div style={{ ...glass({ hot: fo.hot || (slot < 0.5 && !fo.any), f, since: fo.hot ? fo.since : at, accent: c, radius: 28 }), height: '100%', boxSizing: 'border-box', padding: '0 28px', display: 'flex', alignItems: 'center', gap: 22, opacity: 1 - gone,
              transform: `scale(${1 - 0.03 * Math.min(slot, 3)})`, transformOrigin: 'top' }}>
              {it.icon ? <Img src={staticFile(it.icon)} style={{ width: 64, height: 64, borderRadius: 16, objectFit: 'contain' }} /> : <div style={{ width: 64, height: 64, borderRadius: 16, background: c }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Txt size={24} weight={500} color={K.sub}>{it.app}</Txt>
                  <Txt size={22} weight={500} color={K.sub}>{it.time ?? '刚刚'}</Txt>
                </div>
                <Txt role="title" size={34} color="#fff" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.t}</Txt>
              </div>
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 评论墙：几张评论卡像拍在桌上一样落下（从放大 + 阴影大 → 落定），错落摆放；讲到的那张放大 ──
export type Quote = { t: string; who: string; icon?: string; likes?: string };
export const QuoteWall: React.FC<Base & { quotes: Quote[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.quotes.length, acc = b.accent ?? K.acc;
  const cols = n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const cw = (W - 40 * (cols - 1)) / cols * 0.92, chh = (H - 40 * (rows - 1)) / rows * 0.86;
  return (
    <Board b={b}>
      {b.quotes.map((q, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const x = c * (W / cols) + (W / cols - cw) / 2 + (r % 2 ? 30 : -10), y = r * (H / rows) + (H / rows - chh) / 2;
        const at = beatOf(b, i), fo = focusOf(b, f, i);
        const drop = prog(f, at, 12, EZ.gentleIn);
        const sh = lerp(70, 26, drop);
        return (
          <ItemShell key={i} b={b} i={i} loose card={24} style={{ left: x, top: y, width: cw, height: chh }} from={{ scale: 1.18, blur: 8 }}>
            <div style={{ ...glass({ hot: fo.hot, f, since: fo.since, accent: acc, radius: 24 }), height: '100%', boxSizing: 'border-box', padding: '26px 30px', display: 'flex', flexDirection: 'column', gap: 14, boxShadow: `0 ${sh}px ${sh * 2}px rgba(0,0,0,0.55)`, position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', right: 18, top: -30, fontFamily: 'Georgia, serif', fontSize: 200, lineHeight: 1, color: `rgba(${rgb(acc)},0.12)` }}>"</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {q.icon ? <Img src={staticFile(q.icon)} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} /> : <div style={{ width: 44, height: 44, borderRadius: '50%', background: `linear-gradient(135deg, rgba(${rgb(acc)},0.8), rgba(${rgb(acc)},0.3))` }} />}
                <Txt size={26} weight={700} color="#E0E3E8">{q.who}</Txt>
              </div>
              <Txt size={Math.min(36, cw / 16)} weight={500} color={fo.hot ? '#fff' : '#D5D9DF'} style={{ lineHeight: 1.4 }}>{q.t}</Txt>
              {q.likes && <Txt size={24} weight={500} color={K.sub} style={{ marginTop: 'auto' }}>♥ {q.likes}</Txt>}
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// ── 图标墙：官方图标从四处飞进来（带旋转、越来越快），排成整齐的墙；最后中间出一句总结 ──
export type Logo = { icon: string; t?: string };
export const LogoWall: React.FC<Base & { logos: Logo[]; cols?: number; title?: string }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.logos.length, cols = b.cols ?? Math.min(6, n), rows = Math.ceil(n / cols);
  const cell = Math.min(200, (W - 40) / cols, (H - (b.title ? 140 : 0)) / rows);
  const gx = (W - cell * cols) / 2, gy = (H - cell * rows - (b.title ? 120 : 0)) / 2;
  const beat = (i: number) => b.beats?.[i] ?? accelStaggerAt(i, b.at, 7, 0.82);
  const last = beat(n - 1) + 16;
  return (
    <Board b={b}>
      {b.logos.map((L, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const hx = gx + c * cell + cell / 2, hy = gy + r * cell + cell / 2;
        const ang = (i * 137.5 * Math.PI) / 180, d = 700;
        const at = beat(i), p = prog(f, at, 14, EZ.snapSettle);
        if (f < at) return null;
        const x = lerp(hx + Math.cos(ang) * d, hx, p), y = lerp(hy + Math.sin(ang) * d * 0.6, hy, p);
        const fo = focusOf(b, f, i);
        const s = cell * 0.72;
        return (
          <div key={i} style={{ position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s, opacity: clamp((f - at) / 4) * (1 - 0.5 * fo.dim),
            transform: `rotate(${lerp((i % 2 ? 1 : -1) * 90, 0, p)}deg) scale(${1 + 0.12 * fo.heat})` }}>
            <div style={{ ...glass({ hot: fo.hot, f, since: fo.since, radius: 30 }), width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Img src={staticFile(L.icon)} style={{ width: '58%', height: '58%', objectFit: 'contain' }} />
            </div>
            {L.t && <Txt size={22} weight={500} align="center" color={K.sub} style={{ marginTop: 8, whiteSpace: 'nowrap', marginLeft: -40, marginRight: -40 }}>{L.t}</Txt>}
          </div>
        );
      })}
      {b.title && f >= last && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: gy + rows * cell + 50, opacity: clamp((f - last) / 6), transform: `translateY(${(1 - prog(f, last, 14, EZ.snapSettle)) * 24}px)` }}>
          <Txt role="title" size={52} align="center" color="#fff" style={{ textShadow: `0 0 ${30 * glowAt(f, last)}px rgba(${rgb(b.accent ?? K.acc)},0.7)` }}>{b.title}</Txt>
        </div>
      )}
    </Board>
  );
};

// ── 发牌：一叠牌放在右下，讲到一张就从牌堆飞出去，落到扇形的位置（带旋转），最后摊成一排扇面 ──
export const CardDeck: React.FC<Base & { cards: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.cards.length, acc = b.accent ?? K.acc;
  const cw = Math.min(330, (W - 60) / n + 40), chh = cw * 1.32;
  const deckX = W / 2 - cw / 2, deckY = H - chh * 0.55;
  const span = Math.min(W - cw, (cw - 30) * (n - 1));
  return (
    <Board b={b}>
      {b.cards.map((cd, i) => {
        const at = beatOf(b, i), fo = focusOf(b, f, i);
        const t = n === 1 ? 0.5 : i / (n - 1);
        const hx = W / 2 - span / 2 + t * span - cw / 2, hy = (H - chh) / 2 + Math.pow((t - 0.5) * 2, 2) * 40;
        const rot = (t - 0.5) * 16;
        const p = prog(f, at, 16, EZ.snapSettle);
        const deckOp = clamp((f - (b.at - 20)) / 6);
        const x = lerp(deckX + i * 2, hx, p), y = lerp(deckY - i * 3, hy, p), r = lerp(0, rot, p);
        const c = cd.color ?? acc;
        const flip = prog(f, at + 4, 10, EZ.inOut); // 飞出去的路上翻成正面
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y - 14 * fo.heat, width: cw, height: chh, opacity: deckOp * (1 - 0.45 * fo.dim), zIndex: fo.hot ? 50 : i,
            transform: `rotate(${r * (1 - fo.heat)}deg) scale(${1 + 0.06 * fo.heat})`, perspective: 1200 }}>
            <div style={{ position: 'absolute', inset: 0, transform: `rotateY(${(1 - flip) * 180}deg)`, transformStyle: 'preserve-3d' }}>
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', ...glass({ hot: fo.hot, f, since: fo.since, accent: c, radius: 26 }), padding: '30px 28px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {cd.icon && <Img src={staticFile(cd.icon)} style={{ width: 60, height: 60, objectFit: 'contain' }} />}
                <Chip accent={c} size={22}>{String(i + 1).padStart(2, '0')}</Chip>
                {cd.v && <Txt role="title" size={64} color={c} style={{ lineHeight: 1 }}>{cd.v}</Txt>}
                <Txt role="title" size={40} color="#fff">{cd.t}</Txt>
                {cd.sub && <Txt size={26} weight={500} color={K.sub}>{cd.sub}</Txt>}
              </div>
              <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 26, border: `1.5px solid rgba(${rgb(acc)},0.4)`,
                background: `repeating-linear-gradient(45deg, rgba(${rgb(acc)},0.10) 0 12px, rgba(${rgb(acc)},0.04) 12px 24px), #14161A` }} />
            </div>
          </div>
        );
      })}
    </Board>
  );
};
