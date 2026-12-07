// 结构类版式：漏斗 Funnel、金字塔 Pyramid、韦恩图 Venn
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { EZ, glowAt, prog } from './Motion';
import { Base, Board, DEF_H, DEF_W, Draw, Item, ItemShell, Txt, beatOf, focusOf, lerp, rgb } from './Info';

// ── 漏斗：从上往下一层层出现，越往下越窄；粒子从上往下掉，越往下越少 ──
export const Funnel: React.FC<Base & { stages: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.stages.length, acc = b.accent ?? K.acc, a = rgb(acc);
  const gap = 12, sh = (H - gap * (n - 1)) / n;
  const fw = Math.min(W, 1100), left = (W - fw) / 2;
  const wAt = (y: number) => lerp(fw, fw * 0.3, y / H);
  return (
    <Board b={b}>
      {b.stages.map((s, i) => {
        const y0 = i * (sh + gap), y1 = y0 + sh;
        const w0 = wAt(y0), w1 = wAt(y1);
        const fo = focusOf(b, f, i), at = beatOf(b, i);
        const g = fo.hot ? glowAt(f, fo.since) : 0;
        const pts = `${(fw - w0) / 2},0 ${(fw + w0) / 2},0 ${(fw + w1) / 2},${sh} ${(fw - w1) / 2},${sh}`;
        const drops = Math.max(2, Math.round(10 * (1 - i / n)));
        return (
          <ItemShell key={i} b={b} i={i} style={{ left, top: y0, width: fw, height: sh }} from={{ y: -30, blur: 6 }}>
            <svg width={fw} height={sh} style={{ position: 'absolute', overflow: 'visible' }}>
              <polygon points={pts} fill={`rgba(${a},${fo.hot ? 0.2 : 0.07 + 0.05 * (i / n)})`} stroke={`rgba(${a},${fo.hot ? 0.75 : 0.35})`} strokeWidth={1.5}
                style={{ filter: g > 0.01 ? `drop-shadow(0 0 ${30 * g}px rgba(${a},${0.5 * g}))` : undefined }} />
              {f > at + 10 && Array.from({ length: drops }).map((_, k) => {
                const ph = ((f - at) * 2.2 + k * (sh / drops) * 1.7) % sh;
                const wy = lerp(w0, w1, ph / sh) * 0.8;
                const x = fw / 2 + (((k * 37) % 100) / 100 - 0.5) * wy;
                return <circle key={k} cx={x} cy={ph} r={3} fill={acc} opacity={0.55} />;
              })}
            </svg>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
              <Txt role="title" size={Math.min(44, sh * 0.42)} color={fo.hot ? K.ink : '#D5D9DF'}>{s.t}</Txt>
              {s.v && <Txt role="title" size={Math.min(44, sh * 0.42)} color={acc}>{s.v}</Txt>}
            </div>
          </ItemShell>
        );
      })}
    </Board>
  );
};

// 把整组的焦点表换算成单层视角：本层 = 0，别的层 = 1，全亮 = -1
const remapFocus = (b: Base, k: number) => b.focus?.map(([fr, idx]) => [fr, idx === -1 ? -1 : idx === k ? 0 : 1]) as [number, number][] | undefined;

// ── 金字塔：从底层往上一层层"落"上去（地基先有），右边拉线写说明。layers 从塔尖往下写 ──
export const Pyramid: React.FC<Base & { layers: Item[] }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.layers.length, acc = b.accent ?? K.acc, a = rgb(acc);
  const narrow = W < 1000;
  const pw = narrow ? W * 0.62 : Math.min(760, W * 0.5), gap = 10, lh = (H - gap * (n - 1)) / n;
  const px = narrow ? 0 : W * 0.06;
  const order = (i: number) => n - 1 - i; // 底层先出现
  return (
    <Board b={b}>
      {b.layers.map((L, i) => {
        const k = order(i);
        const at = b.beats?.[k] ?? b.at + k * 20;
        const y0 = i * (lh + gap), y1 = y0 + lh;
        const w0 = pw * (y0 / H), w1 = pw * (y1 / H);
        const fo = focusOf(b, f, k), g = fo.hot ? glowAt(f, fo.since) : 0;
        const pts = `${(pw - w0) / 2},0 ${(pw + w0) / 2},0 ${(pw + w1) / 2},${lh} ${(pw - w1) / 2},${lh}`;
        // 落下：加速下坠，落地时压扁一点再回正
        const fall = prog(f, at, 9, EZ.gentleIn);
        const squash = f >= at + 9 ? 1 - 0.06 * Math.max(0, 1 - (f - at - 9) / 6) : 1;
        const tx = px + pw / 2 + w1 / 2 + 24;
        return (
          <React.Fragment key={i}>
            <ItemShell b={{ ...b, beats: [at], focus: remapFocus(b, k) }} i={0} style={{ left: px, top: y0, width: pw, height: lh }} from={{ y: 0, blur: 0 }}>
              <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - fall) * -180}px) scaleY(${squash})`, transformOrigin: 'bottom' }}>
                <svg width={pw} height={lh} style={{ position: 'absolute', overflow: 'visible' }}>
                  {/* 左右两个面一亮一暗，像有光从左上打过来，塔才有体积 */}
                  <polygon points={`${(pw - w0) / 2},0 ${pw / 2},0 ${pw / 2},${lh} ${(pw - w1) / 2},${lh}`} fill={`rgba(${a},${fo.hot ? 0.42 : 0.2 + 0.08 * (1 - i / n)})`} />
                  <polygon points={`${pw / 2},0 ${(pw + w0) / 2},0 ${(pw + w1) / 2},${lh} ${pw / 2},${lh}`} fill={`rgba(${a},${fo.hot ? 0.22 : 0.07 + 0.04 * (1 - i / n)})`} />
                  <polygon points={pts} fill="none" stroke={`rgba(${a},${fo.hot ? 0.9 : 0.45})`} strokeWidth={1.5}
                    style={{ filter: g > 0.01 ? `drop-shadow(0 0 ${30 * g}px rgba(${a},${0.5 * g}))` : undefined }} />
                  <line x1={(pw - w0) / 2} y1={0.75} x2={(pw + w0) / 2} y2={0.75} stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
                </svg>
              </div>
            </ItemShell>
            {!narrow && <Draw pts={[[px + pw / 2 + (w0 + w1) / 4 + 8, y0 + lh / 2], [tx + 30, y0 + lh / 2]]} at={at + 8} dur={8} accent={acc} width={1.5} w={W} h={H} opacity={0.5} />}
            <ItemShell b={{ ...b, beats: [at + 12], focus: remapFocus(b, k) }} i={0} style={{ left: narrow ? pw + 20 : tx + 46, top: y0 + lh / 2 - 34, width: W - (narrow ? pw + 20 : tx + 46) }} from={{ x: -20, blur: 4 }}>
              <Txt role="title" size={40} color={fo.hot ? K.ink : '#D5D9DF'}>{L.t}</Txt>
              {L.sub && <Txt size={26} weight={500} color={K.sub} style={{ marginTop: 4 }}>{L.sub}</Txt>}
            </ItemShell>
          </React.Fragment>
        );
      })}
    </Board>
  );
};

// ── 韦恩图：几个圆从外面滑进来重叠（合并），重叠处最后亮起写结论 ──
export const Venn: React.FC<Base & { sets: Item[]; overlap: string }> = (b) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, n = b.sets.length, acc = b.accent ?? K.acc;
  const r = Math.min(H * 0.36, W * 0.2);
  const cx = W / 2, cy = H / 2 + (n === 3 ? 20 : 0), d = r * 0.62;
  const home = (i: number): [number, number] => n === 2 ? [cx + (i ? d : -d), cy] : [cx + d * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI), cy + d * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI)];
  const oAt = beatOf(b, n);
  const og = glowAt(f, oAt);
  return (
    <Board b={b}>
      {b.sets.map((s, i) => {
        const [hx, hy] = home(i);
        const at = beatOf(b, i);
        const p = prog(f, at, 16, EZ.snapSettle);
        const ox = (hx - cx) * 2.2, oy = (hy - cy) * 2.2;
        const c = s.color ?? (['#8FA9CC', '#9B72CB', '#5FB257'][i] as string);
        const fo = focusOf(b, f, i);
        if (f < at) return null;
        const lx = hx + (hx - cx) * 1.25, ly = hy + (hy - cy) * 1.25 + (n === 2 ? -r - 40 : 0);
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: hx - r + lerp(ox, 0, p), top: hy - r + lerp(oy, 0, p), width: r * 2, height: r * 2, borderRadius: '50%',
              background: `radial-gradient(circle at 50% 40%, rgba(${rgb(c)},0.26), rgba(${rgb(c)},0.10) 70%)`, border: `1.5px solid rgba(${rgb(c)},${fo.hot ? 0.9 : 0.55})`,
              mixBlendMode: 'screen', opacity: Math.min(1, (f - at) / 5) * (1 - 0.5 * fo.dim) }} />
            <div style={{ position: 'absolute', left: lx - 200, top: ly - 26, width: 400, opacity: Math.min(1, Math.max(0, (f - at - 8) / 6)) * (1 - 0.5 * fo.dim) }}>
              <Txt role="title" size={40} align="center" color={c}>{s.t}</Txt>
              {s.sub && <Txt size={26} weight={500} align="center" color={K.sub}>{s.sub}</Txt>}
            </div>
          </React.Fragment>
        );
      })}
      {f >= oAt && (
        <div style={{ position: 'absolute', left: cx - 160, top: cy - 34, width: 320, transform: `scale(${lerp(0.85, 1, prog(f, oAt, 12, EZ.snapSettle))})`, opacity: Math.min(1, (f - oAt) / 5) }}>
          <Txt role="title" size={42} align="center" color="#fff" style={{ textShadow: `0 0 ${20 + 30 * og}px rgba(${rgb(acc)},${0.5 + 0.4 * og})` }}>{b.overlap}</Txt>
        </div>
      )}
    </Board>
  );
};
