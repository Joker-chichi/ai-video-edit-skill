// 分析用的小动画：每个都是"代码怎么画出这种效果"的示意
import React from 'react';
import { F, K, MONO, MaskText, clamp, ease, lerp } from './core';
import type { Role } from './Type';

const rnd = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 同心圆 + 等距径向线（叠在 1920×1080 素材上）
export const Rings: React.FC<{ cx: number; cy: number; p: number; spokes?: number; q?: number; radii?: number[]; c?: string; rot?: number }> = ({ cx, cy, p, spokes = 12, q = 0, radii = [70, 150, 240, 330], c = '#9FD3FF', rot = 0 }) => (
  <g>
    {radii.map((r, i) => {
      const pp = clamp(p * 1.6 - i * 0.18), L = 2 * Math.PI * r;
      return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={c} strokeWidth={5} strokeDasharray={L} strokeDashoffset={L * (1 - pp)} opacity={0.95} transform={`rotate(-90 ${cx} ${cy})`} />;
    })}
    {Array.from({ length: spokes }).map((_, i) => {
      const a = (i / spokes) * Math.PI * 2 + rot, pp = clamp(q * 1.5 - i * 0.03), R = radii[radii.length - 1]! + 40;
      return <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * R * pp} y2={cy + Math.sin(a) * R * pp} stroke={c} strokeWidth={4} opacity={0.85} />;
    })}
    <circle cx={cx} cy={cy} r={10} fill={c} opacity={clamp(p * 3)} />
  </g>
);

// 椭圆轨道族（参数方程）
export const Orbits: React.FC<{ cx: number; cy: number; p: number; t: number; tilt?: number; c?: string }> = ({ cx, cy, p, t, tilt = -12, c = '#C9D8FF' }) => (
  <g transform={`rotate(${tilt} ${cx} ${cy})`}>
    {[190, 290, 400, 520, 650].map((a, i) => {
      const b = a * 0.3, pp = clamp(p * 1.5 - i * 0.15), L = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
      const th = t * (1.6 - i * 0.2) + i;
      return (
        <g key={i}>
          <ellipse cx={cx} cy={cy} rx={a} ry={b} fill="none" stroke={c} strokeWidth={4} strokeDasharray={L} strokeDashoffset={L * (1 - pp)} opacity={0.9} />
          <circle cx={cx + a * Math.cos(th)} cy={cy + b * Math.sin(th)} r={10} fill="#fff" opacity={pp} />
        </g>
      );
    })}
  </g>
);

// 手绘线 vs 代码线
export const HandVsCode: React.FC<{ p: number; w?: number }> = ({ p, w = 460 }) => {
  const r = rnd(7);
  let d = 'M20 60';
  for (let x = 30; x <= w - 20; x += 14) d += ` L${x} ${60 + (r() - 0.5) * 16 + Math.sin(x / 40) * 6}`;
  const L = w * 1.4;
  return (
    <svg width={w} height={240}>
      <text x={20} y={30} fill={K.sub} fontFamily={F} fontSize={26}>手绘</text>
      <path d={d} stroke="#B9B2A6" strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - clamp(p * 1.4))} />
      <text x={20} y={150} fill={K.acc} fontFamily={F} fontSize={26}>代码</text>
      <path d={`M20 190 C ${w * 0.35} 150, ${w * 0.65} 230, ${w - 20} 190`} stroke="#9FD3FF" strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - clamp(p * 1.4 - 0.3))} />
    </svg>
  );
};

// 随机半径 + 随机角度的墨点
export const Spray: React.FC<{ p: number; w?: number; h?: number; n?: number; c?: string }> = ({ p, w = 420, h = 300, n = 70, c = '#E6E9EE' }) => {
  const r = rnd(3);
  const cx = w / 2, cy = h / 2;
  return (
    <svg width={w} height={h}>
      {Array.from({ length: n }).map((_, i) => {
        const a = r() * Math.PI * 2, rad = Math.pow(r(), 0.6) * (Math.min(w, h) / 2 - 12), s = 2 + r() * 9;
        const pp = clamp(p * 1.6 - (i / n) * 0.8);
        return <circle key={i} cx={cx + Math.cos(a) * rad * ease(pp)} cy={cy + Math.sin(a) * rad * ease(pp)} r={s} fill={c} opacity={pp > 0 ? 0.92 : 0} />;
      })}
      <circle cx={cx} cy={cy} r={26} fill={c} opacity={clamp(p * 4)} />
    </svg>
  );
};

// 等距网点：一行一行画出来
export const DotGrid: React.FC<{ p: number; cols?: number; rows?: number; gap?: number; c?: string }> = ({ p, cols = 11, rows = 7, gap = 36, c = '#E7B95B' }) => (
  <svg width={cols * gap} height={rows * gap}>
    {Array.from({ length: rows * cols }).map((_, i) => {
      const x = i % cols, y = Math.floor(i / cols), pp = clamp(p * 1.5 * rows - y - x / cols);
      return <circle key={i} cx={x * gap + gap / 2} cy={y * gap + gap / 2} r={(gap / 2 - 5) * ease(pp)} fill={c} opacity={0.9} />;
    })}
  </svg>
);

// 贝塞尔路径：画线 + 控制柄（均一描边）
export const Bezier: React.FC<{ p: number; t: number; w?: number; h?: number }> = ({ p, t, w = 520, h = 300 }) => {
  const k = Math.sin(t * 2) * 30;
  const P0 = [40, 230], C1 = [140, 30 + k], C2 = [360, 290 - k], P1 = [480, 80];
  const d = `M${P0[0]} ${P0[1]} C ${C1[0]} ${C1[1]}, ${C2[0]} ${C2[1]}, ${P1[0]} ${P1[1]}`;
  const L = 700, q = clamp(p * 1.4);
  const dot = (pt: number[], c: string, o: number) => <circle cx={pt[0]} cy={pt[1]} r={11} fill={c} opacity={o} />;
  return (
    <svg width={w} height={h}>
      <line x1={P0[0]} y1={P0[1]} x2={C1[0]} y2={C1[1]} stroke={K.sub} strokeWidth={3} strokeDasharray="8 8" opacity={clamp(p * 3 - 0.5)} />
      <line x1={P1[0]} y1={P1[1]} x2={C2[0]} y2={C2[1]} stroke={K.sub} strokeWidth={3} strokeDasharray="8 8" opacity={clamp(p * 3 - 0.5)} />
      <path d={d} stroke="#fff" strokeWidth={9} fill="none" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - q)} />
      {dot(P0, '#9FD3FF', clamp(p * 4))}{dot(P1, '#9FD3FF', clamp(p * 4 - 1.5))}
      {dot(C1, '#E7B95B', clamp(p * 3 - 0.5))}{dot(C2, '#E7B95B', clamp(p * 3 - 0.5))}
    </svg>
  );
};

// 关键帧轨道：两个 ◆ 之间插值
export const KeyTrack: React.FC<{ p: number; t: number; w?: number }> = ({ p, t, w = 560 }) => {
  const u = ease(((t % 1.8) / 1.8) * 1.25);
  const x0 = 40, x1 = w - 40;
  return (
    <svg width={w} height={170} opacity={clamp(p * 2)}>
      <line x1={x0} y1={110} x2={x1} y2={110} stroke={K.line} strokeWidth={4} />
      <line x1={x0} y1={110} x2={lerp(x0, x1, u)} y2={110} stroke="#9FD3FF" strokeWidth={4} />
      {[x0, x1].map((x, i) => <rect key={i} x={x - 14} y={96} width={28} height={28} transform={`rotate(45 ${x} 110)`} fill="#E7B95B" />)}
      <circle cx={lerp(x0, x1, u)} cy={50} r={26} fill="#9FD3FF" />
      <text x={x0 - 10} y={160} fill={K.sub} fontFamily={MONO} fontSize={22}>key A</text>
      <text x={x1 - 60} y={160} fill={K.sub} fontFamily={MONO} fontSize={22}>key B</text>
    </svg>
  );
};

// 沿椭圆等距排三角形（牙齿）
export const Teeth: React.FC<{ p: number; w?: number; h?: number; n?: number }> = ({ p, w = 480, h = 280, n = 18 }) => {
  const cx = w / 2, cy = h / 2, a = w / 2 - 40, b = h / 2 - 40;
  return (
    <svg width={w} height={h}>
      <ellipse cx={cx} cy={cy} rx={a} ry={b} fill="none" stroke={K.sub} strokeWidth={3} strokeDasharray="6 8" opacity={clamp(p * 3)} />
      {Array.from({ length: n }).map((_, i) => {
        const th = (i / n) * Math.PI * 2, x = cx + a * Math.cos(th), y = cy + b * Math.sin(th);
        const pp = clamp(p * 1.6 * n / 10 - i * 0.12), s = 22 * ease(pp);
        const ang = (Math.atan2(cy - y, cx - x) * 180) / Math.PI;
        return <path key={i} d={`M${-s * 0.6} 0 L${s * 0.6} 0 L0 ${s * 1.6} Z`} fill="#E6E9EE" transform={`translate(${x} ${y}) rotate(${ang - 90})`} />;
      })}
    </svg>
  );
};

// 胶片：逐帧手绘（被划掉）
export const FilmStrip: React.FC<{ p: number; x: number; n?: number }> = ({ p, x, n = 10 }) => (
  <svg width={n * 66 + 20} height={150}>
    <rect x={0} y={0} width={n * 66 + 20} height={150} rx={10} fill="#1B1D22" />
    {Array.from({ length: n }).map((_, i) => (
      <g key={i} opacity={clamp(p * 2 * n / 4 - i * 0.4)}>
        <rect x={14 + i * 66} y={30} width={56} height={90} rx={4} fill="#2C2F36" />
        <circle cx={42 + i * 66} cy={60} r={10} fill="#8A8F99" />
        <path d={`M${42 + i * 66} 72 L${42 + i * 66 + Math.sin(i) * 8} 100`} stroke="#8A8F99" strokeWidth={6} strokeLinecap="round" />
      </g>
    ))}
    <line x1={10} y1={140} x2={n * 66 + 10} y2={10} stroke="#E5484D" strokeWidth={10} strokeLinecap="round" strokeDasharray={n * 70} strokeDashoffset={n * 70 * (1 - clamp(x))} />
  </svg>
);

// 透视消失线（叠在 1920×1080 素材上）
export const Vanish: React.FC<{ vx: number; vy: number; p: number; c?: string }> = ({ vx, vy, p, c = '#9FD3FF' }) => (
  <g>
    {[[0, 0], [1920, 0], [0, 1080], [1920, 1080], [0, 540], [1920, 540], [700, 1080], [1300, 1080]].map(([x, y], i) => (
      <line key={i} x1={x} y1={y} x2={lerp(x!, vx, clamp(p * 1.4 - i * 0.05))} y2={lerp(y!, vy, clamp(p * 1.4 - i * 0.05))} stroke={c} strokeWidth={4} opacity={0.85} />
    ))}
    <circle cx={vx} cy={vy} r={14} fill={c} opacity={clamp(p * 2 - 1)} />
  </g>
);

// 程序化方块城：CSS 3D 立方体从地面长出来，窗格是重复图案
const Box: React.FC<{ x: number; z: number; w: number; d: number; h: number; c: string; win: string }> = ({ x, z, w, d, h, c, win }) => {
  const face = (tr: string, fw: number, fh: number, bg: string): React.CSSProperties => ({ position: 'absolute', left: -fw / 2, top: -fh / 2, width: fw, height: fh, transform: tr, background: bg, boxShadow: 'inset 0 0 0 2px rgba(159,211,255,0.55)' });
  const wins = `repeating-linear-gradient(90deg, transparent 0 10px, ${win} 10px 20px, transparent 20px 26px), ${c}`;
  const winMask = `repeating-linear-gradient(0deg, transparent 0 8px, rgba(0,0,0,0.55) 8px 16px)`;
  return (
    <div style={{ position: 'absolute', transformStyle: 'preserve-3d', transform: `translate3d(${x}px, ${-h / 2}px, ${z}px)` }}>
      <div style={{ ...face(`translateZ(${d / 2}px)`, w, h, wins) }}><div style={{ width: '100%', height: '100%', background: winMask }} /></div>
      <div style={{ ...face(`rotateY(180deg) translateZ(${d / 2}px)`, w, h, c) }} />
      <div style={{ ...face(`rotateY(90deg) translateZ(${w / 2}px)`, d, h, wins) }}><div style={{ width: '100%', height: '100%', background: winMask }} /></div>
      <div style={{ ...face(`rotateY(-90deg) translateZ(${w / 2}px)`, d, h, c) }} />
      <div style={{ ...face(`rotateX(90deg) translateZ(${h / 2}px)`, w, d, '#2A3142') }} />
    </div>
  );
};
export const CubeCity: React.FC<{ p: number; t: number; copies: number }> = ({ p, t, copies }) => {
  const r = rnd(11);
  const base = Array.from({ length: 6 }).map((_, i) => ({ x: (i % 3) * 120 - 120, z: Math.floor(i / 3) * 120 - 60, w: 80 + r() * 20, d: 80 + r() * 20, h: 140 + r() * 220 }));
  const all: { x: number; z: number; w: number; d: number; h: number; k: number }[] = [];
  for (let c = 0; c < 3; c++) base.forEach((b, i) => all.push({ ...b, x: b.x + (c - 1) * 380, k: c * 6 + i }));
  return (
    <div style={{ position: 'absolute', transformStyle: 'preserve-3d', transform: `rotateX(-18deg) rotateY(${-28 + t * 6}deg)` }}>
      <div style={{ position: 'absolute', left: -700, top: -300, width: 1400, height: 600, transform: 'rotateX(90deg)', background: 'repeating-linear-gradient(0deg, rgba(159,211,255,0.16) 0 2px, transparent 2px 60px), repeating-linear-gradient(90deg, rgba(159,211,255,0.16) 0 2px, transparent 2px 60px)' }} />
      {all.map((b, i) => {
        const c = Math.floor(b.k / 6);
        const grow = c === 1 ? ease(p * 1.5 - (b.k % 6) * 0.08) : ease(copies * 1.5 - (c === 0 ? 0 : 0.3));
        if (grow <= 0.01) return null;
        return <Box key={i} x={b.x} z={b.z} w={b.w} d={b.d} h={b.h * grow} c="#1C2333" win="rgba(255,214,120,0.85)" />;
      })}
    </div>
  );
};

// 分析块标题 + 代码签组合用
export const Label: React.FC<{ text: string; p: number; c?: string; size?: number; role?: Role; tilt?: number }> = ({ text, p, c = K.ink, size = 34, role = 'info', tilt = 0 }) => (
  <div><MaskText text={text} p={p} size={size} color={c} role={role} tilt={tilt} /></div>
);
