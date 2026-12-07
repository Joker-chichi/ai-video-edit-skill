// 信息版式的公共零件：跟口播逐项出现、焦点跟着讲、玻璃卡、连线描画、流动粒子
// 版式排法参考 herk-edit-kit 的 Kallaway 风格卡片库（只借排法，代码重写）；动效参数用 Motion.tsx。
// 和 PPT 的区别（每个组件都要守）：没有固定页眉；一项一项跟口播出现；讲到哪项哪项亮、其余压暗；
// 项和项之间有因果（连线描出来、粒子流过去、撞开、合并）；全幅（插入间隔）和半幅（人在一侧）两种尺寸。
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { K } from './tokens';
import { FONT, Role } from './Type';
import { EZ, glowAt, motionStyle, prog } from './Motion';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Item = { t: string; sub?: string; v?: string; icon?: string; color?: string };
export type Base = {
  at: number; // 第一项出现的帧（成片帧）
  beats?: number[]; // 每项出现的帧，对齐口播（比说出那个词早约 5 帧）；不给就每 20 帧一项
  focus?: [number, number][]; // 焦点时间表 [帧, 第几项]，-1 = 全部正常亮
  outAt?: number; // 离场帧（加速离开）
  w?: number; // 占用宽度，默认全幅 1500；人在一侧时用半幅 ≈ 780
  h?: number; // 占用高度，默认 760
  accent?: string; // 主色：默认冰川蓝；品牌出现用品牌色
  ghost?: string; // 背后的巨型描边字（PRO、2026、×10），给画面一个大小反差；不给就没有
  flat?: boolean; // true = 不进 3D（默认整组在 3D 里：镜头转进来 + 缓慢漂移）
};
export const DEF_W = 1500, DEF_H = 760;
export const GAP = 20; // 跟口播的列表，一项约 0.7 秒

export const beatOf = (b: Base, i: number) => b.beats?.[i] ?? b.at + i * GAP;

export const rgb = (hex: string) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

/** 焦点状态：hot = 正在讲这一项；dim = 其他项被压暗的程度（0–1，6 帧过渡）；since = 变成焦点的帧 */
export const focusOf = (b: Base, f: number, i: number) => {
  const fx = b.focus ?? [];
  let cur = -1, since = -999, prev = -1;
  for (const [fr, idx] of fx) if (fr <= f) { prev = cur; cur = idx; since = fr; }
  const t = clamp((f - since) / 6);
  const dimNow = cur >= 0 && cur !== i ? 1 : 0;
  const dimPrev = prev >= 0 && prev !== i ? 1 : 0;
  const heat = lerp(prev === i ? 1 : 0, cur === i ? 1 : 0, EZ.softLand(clamp((f - since) / 8)));
  return { hot: cur === i, dim: lerp(dimPrev, dimNow, EZ.softLand(t)), heat, since: cur === i ? since : -999, any: cur >= 0 };
};

// 错落表：卡片类版式默认带一点倾斜和高低差，静帧不板正（每项固定，不随时间变）
const TILT = [-1.1, 0.7, -0.5, 1.0, -0.8, 0.5, -0.4, 0.9];
const YOFF = [0, 12, -8, 6, -10, 8, -4, 10];

/** 每一项的外壳：进场（运动为主，时长每项略不同）、落位轻颤、之后各自轻漂浮（≤4px，相位错开）、
 *  焦点时往前站 + 背后亮光 + 扫光（card=圆角时）、其余压暗、离场加速。
 *  loose = 卡片类版式用：加一点倾斜和高低差。 */
export const ItemShell: React.FC<{ b: Base; i: number; from?: { x?: number; y?: number; scale?: number; blur?: number }; style?: React.CSSProperties; children: React.ReactNode; hero?: boolean; outDelay?: number; glow?: string | false; loose?: boolean; card?: number; still?: boolean }> = ({ b, i, from, style, children, hero, outDelay, glow, loose, card, still }) => {
  const f = useCurrentFrame();
  const at = beatOf(b, i);
  const dur = hero ? 16 : 11 + ((i * 5) % 4); // 11–14 帧，不让每项同一个节拍
  const m = motionStyle(f, { at, dur, from: from ?? { y: 34, blur: 6 }, hero, outAt: b.outAt !== undefined ? b.outAt + (outDelay ?? i * 2) : undefined, to: { y: -30, scale: 0.96, blur: 6 } });
  const { dim, heat, since, hot } = focusOf(b, f, i);
  const op = (m.opacity as number) * (1 - 0.5 * dim);
  const ga = glow === false ? null : rgb(glow ?? b.accent ?? K.acc);
  // 落位轻颤：落定后 10 帧内放大 1.8% 再回来（hero 已有回弹，不叠）
  const k = f - (at + dur);
  const bump = !hero && k >= 0 && k < 10 ? 0.018 * Math.sin((k / 10) * Math.PI) * (1 - k / 10) : 0;
  // 轻漂浮：落定后 20 帧淡入，振幅 ≤4px / 0.35°，每项周期和相位都不同
  const amp = still ? 0 : clamp((f - at - dur) / 20);
  const per = 52 + ((i * 13) % 23);
  const fy = amp * 4 * Math.sin((f - at) / per * Math.PI * 2 * 0.5 + i * 1.7);
  const fx = amp * 2 * Math.sin((f - at) / (per * 1.6) * Math.PI + i * 2.3);
  const fr = amp * 0.35 * Math.sin((f - at) / (per * 1.3) * Math.PI + i);
  const tilt = loose ? TILT[i % TILT.length] : 0, yo = loose ? YOFF[i % YOFF.length] : 0;
  const lift = -10 * heat;
  const tf = `translate(${fx.toFixed(2)}px, ${(fy + yo + lift).toFixed(2)}px) rotate(${(tilt * (1 - heat) + fr).toFixed(3)}deg) scale(${(1 + 0.04 * heat + bump).toFixed(4)})`;
  // 扫光：成为焦点的那一刻，一道斜光从左扫到右（16 帧）
  const sw = card !== undefined && hot ? prog(f, since, 16, EZ.inOut) : 1;
  return (
    <div style={{ position: 'absolute', ...style, ...m, opacity: op, zIndex: heat > 0.01 ? 5 : undefined, filter: [m.filter, dim > 0.02 ? `blur(${(1.6 * dim).toFixed(2)}px)` : ''].filter(Boolean).join(' ') || undefined }}>
      {ga && heat > 0.01 && <div style={{ position: 'absolute', inset: '-25% -15%', borderRadius: '50%', background: `radial-gradient(closest-side, rgba(${ga},${(0.22 * heat).toFixed(3)}), transparent)`, filter: 'blur(20px)', pointerEvents: 'none' }} />}
      <div style={{ position: 'relative', width: '100%', height: '100%', transform: tf }}>
        {children}
        {sw > 0 && sw < 1 && (
          <div style={{ position: 'absolute', inset: 0, borderRadius: card, overflow: 'hidden', pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', top: '-20%', bottom: '-20%', width: '35%', left: `${lerp(-45, 115, sw)}%`, transform: 'skewX(-18deg)', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent)' }} />
          </div>
        )}
      </div>
    </div>
  );
};

/** 玻璃卡样式：半透明底 + 顶部发丝高光 + 细边；hot 时边框染主色并亮一下（事件光）。 */
export const glass = (o: { hot?: boolean; since?: number; f?: number; accent?: string; radius?: number; tint?: number } = {}): React.CSSProperties => {
  const a = rgb(o.accent ?? K.acc);
  const g = o.hot && o.f !== undefined && o.since !== undefined ? glowAt(o.f, o.since) : 0;
  return {
    background: `linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.015) 45%), linear-gradient(rgba(${a},${o.hot ? 0.12 + (o.tint ?? 0) : 0}), rgba(${a},${o.hot ? 0.12 + (o.tint ?? 0) : 0})), rgba(20,22,26,0.9)`,
    border: `1.5px solid ${o.hot ? `rgba(${a},0.55)` : 'rgba(255,255,255,0.10)'}`,
    borderRadius: o.radius ?? 26,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.10), 0 26px 70px rgba(0,0,0,0.5)${g > 0.01 ? `, 0 0 ${Math.round(40 * g)}px rgba(${a},${(0.45 * g).toFixed(3)})` : o.hot ? `, 0 0 28px rgba(${a},0.16)` : ''}`,
  };
};

/** 文字：按角色用字体；默认带压暗背景用的阴影。 */
export const Txt: React.FC<{ role?: Role; size?: number; color?: string; w?: number; align?: 'left' | 'center' | 'right'; weight?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ role = 'info', size = 44, color = K.ink, w, align = 'left', weight, style, children }) => (
  <div style={{ fontFamily: FONT(role), fontWeight: weight ?? (role === 'accent' ? 400 : 700), fontSize: size, color, lineHeight: 1.22, width: w, textAlign: align, textShadow: '0 2px 14px rgba(0,0,0,0.55)', textWrapStyle: 'balance', ...style }}>{children}</div>
);

/** 小标签胶囊（等宽字）：时间、档位名、数据。 */
export const Chip: React.FC<{ accent?: string; size?: number; children: React.ReactNode; style?: React.CSSProperties; solid?: boolean }> = ({ accent = K.acc, size = 26, children, style, solid }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: `${size * 0.3}px ${size * 0.8}px`, borderRadius: 999,
    border: `1.5px solid rgba(${rgb(accent)},0.5)`, background: solid ? accent : `rgba(${rgb(accent)},0.08)`, color: solid ? '#0A0B0E' : accent,
    fontFamily: FONT('code'), fontWeight: 700, fontSize: size, letterSpacing: 1, whiteSpace: 'nowrap', ...style }}>{children}</div>
);

/** 发光的节点圆点；落下时轻微探过头（popOver 的感觉用 snapSettle 近似）。 */
export const Node: React.FC<{ x: number; y: number; at: number; r?: number; accent?: string; hot?: boolean }> = ({ x, y, at, r = 11, accent = K.acc, hot }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 10, EZ.snapSettle);
  if (f < at) return null;
  const a = rgb(accent);
  return <div style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', transform: `scale(${p})`,
    background: hot ? accent : `rgba(${a},0.85)`, boxShadow: `0 0 ${hot ? 22 : 12}px rgba(${a},${hot ? 0.8 : 0.5})` }} />;
};

/** 折线（点列）按进度描出来；flow=true 时有亮点沿线流动（表示"流过去 / 传过去"）。 */
export const Draw: React.FC<{ pts: [number, number][]; at: number; dur?: number; accent?: string; width?: number; flow?: boolean; dash?: boolean; w: number; h: number; arrow?: boolean; opacity?: number }> = ({ pts, at, dur = 14, accent = K.acc, width = 2.5, flow, dash, w, h, arrow, opacity = 0.7 }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const L = segs.reduce((a, b) => a + b, 0);
  const t = prog(f, at, dur, EZ.inOut);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  const at_ = (u: number) => { // 沿线距离 u 处的点
    let s = u;
    for (let i = 0; i < segs.length; i++) {
      if (s <= segs[i]) { const k = s / (segs[i] || 1); return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; }
      s -= segs[i];
    }
    return pts[pts.length - 1];
  };
  const a = rgb(accent);
  const tip = at_(L * t);
  const n = Math.max(1, Math.round(L / 160));
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
  return (
    <svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}>
      <path d={d} fill="none" stroke={`rgba(${a},${opacity})`} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray={dash ? '2 12' : `${L * t} ${L}`} style={dash ? { clipPath: undefined } : undefined} />
      {t < 1 && <circle cx={tip[0]} cy={tip[1]} r={width * 2.2} fill={accent} style={{ filter: `drop-shadow(0 0 8px rgba(${a},0.9))` }} />}
      {arrow && t >= 1 && <path d="M-14,-8 L0,0 L-14,8" transform={`translate(${last[0]},${last[1]}) rotate(${(ang * 180) / Math.PI})`} fill="none" stroke={`rgba(${a},0.9)`} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
      {flow && t >= 1 && Array.from({ length: n }).map((_, k) => {
        const u = (((f - at - dur) * 4 + (k * L) / n) % L + L) % L;
        const p = at_(u);
        return <circle key={k} cx={p[0]} cy={p[1]} r={width * 1.5} fill={accent} opacity={0.9} style={{ filter: `drop-shadow(0 0 6px rgba(${a},0.9))` }} />;
      })}
    </svg>
  );
};

/** 整组的容器：给定宽高，内部按绝对坐标排。 */
export const Board: React.FC<{ b: Base; children: React.ReactNode; style?: React.CSSProperties }> = ({ b, children, style }) => {
  const f = useCurrentFrame();
  const W = b.w ?? DEF_W, H = b.h ?? DEF_H, a = rgb(b.accent ?? K.acc);
  const t0 = b.at - 18; // 镜头比第一项早一点转进来
  const sw = prog(f, t0, 34, EZ.softLand);
  const out = b.outAt !== undefined ? prog(f, b.outAt, 14, EZ.accelExit) : 0;
  const ry = b.flat ? 0 : lerp(-9, 0, sw) + 1.6 * Math.sin((f - t0) / 70) + 8 * out;
  const rx = b.flat ? 0 : lerp(7, 3, sw) + 0.8 * Math.sin((f - t0) / 95 + 1);
  const gs = prog(f, t0 + 4, 30, EZ.softLand);
  return (
    <div style={{ position: 'relative', width: W, height: H, perspective: 2400, ...style }}>
      {/* 主色光池：整组后面一团很淡的光，慢呼吸 */}
      <div style={{ position: 'absolute', left: '10%', right: '10%', top: '5%', bottom: '5%', borderRadius: '50%', background: `radial-gradient(closest-side, rgba(${a},${(0.09 + 0.02 * Math.sin(f / 50)) * gs * (1 - out)}), transparent)`, filter: 'blur(40px)', pointerEvents: 'none' }} />
      {b.ghost && (
        <div style={{ position: 'absolute', left: -300, right: -300, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
          opacity: gs * (1 - out), transform: `translateX(${lerp(60, 0, gs) - (f - t0) * 0.25}px) scale(${lerp(1.12, 1, gs)})` }}>
          <div style={{ fontFamily: FONT('title'), fontSize: Math.min(H * 0.78, 620), lineHeight: 1, letterSpacing: -10, color: 'transparent', WebkitTextStroke: `2px rgba(${a},0.16)`, whiteSpace: 'nowrap',
            backgroundImage: `linear-gradient(180deg, rgba(${a},0.07), transparent 75%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>{b.ghost}</div>
        </div>
      )}
      <div style={{ position: 'absolute', inset: 0, transform: `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`, transformStyle: 'preserve-3d' }}>{children}</div>
    </div>
  );
};

/** 数字跟着进度涨：p 取 0–1；带千分位时用 sep=true。 */
export const countUp = (v: number, p: number, decimals = 0, sep = false) => {
  const x = v * p;
  const s = x.toFixed(decimals);
  return sep ? Number(s).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : s;
};

/** 打勾：一笔描出来（SVG 描边动画）。 */
export const Tick: React.FC<{ at: number; size?: number; color?: string; width?: number; cross?: boolean }> = ({ at, size = 34, color = K.acc, width = 4, cross }) => {
  const f = useCurrentFrame();
  const t = prog(f, at, 8, EZ.inOut);
  if (f < at) return <div style={{ width: size, height: size }} />;
  const d = cross ? 'M8,8 L26,26 M26,8 L8,26' : 'M6,18 L14,26 L28,9';
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" style={{ overflow: 'visible', flexShrink: 0 }}>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - t} style={{ filter: `drop-shadow(0 0 6px rgba(${rgb(color)},0.6))` }} />
    </svg>
  );
};
