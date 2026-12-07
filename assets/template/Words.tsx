// 单个词的动效：每个词的动作跟着词义走，不再一律套边框印章
// t = 从触发时刻起的秒数（可为负，负数时不显示）
import React from 'react';
import { F, K, MONO, clamp, ease, lerp } from './core';
import { FONT } from './Type';

const spr = (t: number, k = 9, d = 5) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(k * t)); // 带回弹的 0→1
const chars = (s: string) => Array.from(s);

// 吊打：字从上面砸下来，落地压扁回弹，裂纹和冲击波往外扩
export const Smash: React.FC<{ text: string; t: number; c: string; size?: number }> = ({ text, t, c, size = 120 }) => {
  if (t < 0) return null;
  const cs = chars(text);
  return (
    <div style={{ position: 'relative', display: 'inline-flex', gap: 6 }}>
      <svg width={size * cs.length * 2.4} height={size * 1.6} style={{ position: 'absolute', left: -size * cs.length * 0.7, top: size * 0.15, overflow: 'visible' }}>
        {[0, 1].map((i) => {
          const u = clamp((t - 0.12 - i * 0.1) / 0.6);
          const cx = size * cs.length * 1.2, cy = size * 1.05;
          return <ellipse key={i} cx={cx} cy={cy} rx={lerp(20, size * 2.2, ease(u))} ry={lerp(6, size * 0.45, ease(u))} fill="none" stroke={c} strokeWidth={6 * (1 - u)} opacity={1 - u} />;
        })}
        {[-150, -120, -60, -30, 200, 230, 300, 330].map((a, i) => {
          const r = (a * Math.PI) / 180, u = ease(clamp((t - 0.1) / 0.25)), L = size * (0.9 + (i % 3) * 0.35);
          const cx = size * cs.length * 1.2, cy = size * 1.05;
          return <path key={i} d={`M${cx + Math.cos(r) * size * 0.5} ${cy + Math.sin(r) * size * 0.15} l${Math.cos(r) * L * u * 0.5} ${Math.sin(r) * L * u * 0.18} l${Math.cos(r + 0.4) * L * u * 0.5} ${Math.sin(r + 0.4) * L * u * 0.18}`} stroke={c} strokeWidth={4} fill="none" opacity={0.8 * clamp(2 - t)} />;
        })}
      </svg>
      {cs.map((ch, i) => {
        const tt = t - i * 0.07, fall = clamp(tt / 0.16);
        const land = tt - 0.16;
        const sq = land > 0 ? 1 - 0.28 * Math.exp(-land * 9) * Math.cos(land * 22) : 1;
        return (
          <div key={i} style={{ fontFamily: FONT('accent'), fontWeight: 400, fontSize: size, color: c, lineHeight: 1, opacity: tt > 0 ? 1 : 0,
            transform: `translateY(${(1 - fall * fall) * -size * 3}px) scale(${2 - sq}, ${sq})`, transformOrigin: '50% 100%', textShadow: `0 0 40px ${c}66, 0 10px 30px rgba(0,0,0,0.6)` }}>{ch}</div>
        );
      })}
    </div>
  );
};

// 代码写的：字先是乱码在跳，再逐个"解码"定住
const POOL = '01{}<>/=;#$%&*[]代码函数变量循环渲染像素';
export const Decode: React.FC<{ text: string; t: number; c: string; size?: number }> = ({ text, t, c, size = 64 }) => {
  if (t < 0) return null;
  const cs = chars(text);
  return (
    <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 2, fontFamily: F, fontWeight: 700, fontSize: size, whiteSpace: 'nowrap' }}>
      <span style={{ fontFamily: MONO, color: K.sub, fontSize: size * 0.7, marginRight: 8 }}>{'<'}</span>
      {cs.map((ch, i) => {
        const settle = 0.25 + i * 0.16, done = t >= settle;
        const g = POOL[Math.floor((t * 24 + i * 7) % POOL.length)];
        return <span key={i} style={{ color: done ? c : '#6E7B8F', fontFamily: done ? F : MONO, textShadow: done ? `0 0 24px ${c}55` : 'none', display: 'inline-block', minWidth: size * 0.95, textAlign: 'center' }}>{done ? ch : g}</span>;
      })}
      <span style={{ fontFamily: MONO, color: K.sub, fontSize: size * 0.7, marginLeft: 8 }}>{'/>'}</span>
    </div>
  );
};

// 批量复用：词自己被复制成一排排，越往后越淡
export const Clone: React.FC<{ text: string; t: number; c: string; size?: number }> = ({ text, t, c, size = 60 }) => {
  if (t < 0) return null;
  const rows = 3, cols = 3;
  return (
    <div style={{ position: 'relative', width: size * 4.6 * cols, height: size * 1.5 * rows }}>
      {Array.from({ length: rows * cols }).map((_, k) => {
        const r = Math.floor(k / cols), cc = k % cols, d = r + cc;
        const p = spr(t - d * 0.09);
        return (
          <div key={k} style={{ position: 'absolute', left: cc * size * 4.4, top: r * size * 1.4, fontFamily: F, fontWeight: 800, fontSize: size, color: k === 0 ? c : 'transparent',
            WebkitTextStroke: k === 0 ? undefined : `2px ${c}`, opacity: clamp(p * 2) * (k === 0 ? 1 : lerp(0.75, 0.2, d / 4)), transform: `translate(${(1 - p) * -size * 2}px, ${(1 - p) * -size}px)`, whiteSpace: 'nowrap' }}>{text}</div>
        );
      })}
    </div>
  );
};

// 关键帧 + 插值：字从 ◆A 滑到 ◆B，中间留插值残影
export const Tween: React.FC<{ text: string; t: number; c: string; size?: number; dist?: number }> = ({ text, t, c, size = 56, dist = 380 }) => {
  if (t < 0) return null;
  const u = ease(clamp((t - 0.15) / 0.7));
  const ghosts = 6;
  return (
    <div style={{ position: 'relative', width: dist + size * 6, height: size * 2.6 }}>
      <svg width={dist + size * 6} height={size * 2.6} style={{ position: 'absolute' }}>
        <line x1={20} y1={size * 2.2} x2={20 + dist + size * 2} y2={size * 2.2} stroke={K.line} strokeWidth={4} />
        <line x1={20} y1={size * 2.2} x2={20 + (dist + size * 2) * u} y2={size * 2.2} stroke={c} strokeWidth={4} />
        {[20, 20 + dist + size * 2].map((x, i) => <rect key={i} x={x - 12} y={size * 2.2 - 12} width={24} height={24} transform={`rotate(45 ${x} ${size * 2.2})`} fill="#E7B95B" opacity={clamp(t * 5)} />)}
      </svg>
      {Array.from({ length: ghosts }).map((_, i) => {
        const gu = (i / ghosts) * u;
        return <div key={i} style={{ position: 'absolute', left: gu * dist, top: 0, fontFamily: F, fontWeight: 800, fontSize: size, color: c, opacity: 0.12 + i * 0.05, whiteSpace: 'nowrap' }}>{text}</div>;
      })}
      <div style={{ position: 'absolute', left: u * dist, top: 0, fontFamily: F, fontWeight: 800, fontSize: size, color: c, whiteSpace: 'nowrap', textShadow: `0 0 30px ${c}55` }}>{text}</div>
    </div>
  );
};

// 去试试：字波浪弹起，旁边画出箭头
export const Nudge: React.FC<{ text: string; t: number; c: string; size?: number; dir?: number }> = ({ text, t, c, size = 60, dir = -1 }) => {
  if (t < 0) return null;
  const cs = chars(text);
  const draw = ease(clamp((t - 0.2) / 0.45));
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 18, flexDirection: dir < 0 ? 'row' : 'row-reverse' }}>
      <svg width={150} height={80} style={{ transform: dir < 0 ? 'scaleX(-1)' : undefined }}>
        <path d="M10 50 Q 70 10 130 40" stroke={c} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={150} strokeDashoffset={150 * (1 - draw)} />
        <path d="M112 22 L132 41 L106 50" stroke={c} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={draw > 0.9 ? 1 : 0} />
      </svg>
      <div style={{ display: 'inline-flex' }}>
        {cs.map((ch, i) => {
          const tt = t - i * 0.08, y = tt > 0 ? -Math.max(0, Math.sin(Math.min(tt, 0.5) * Math.PI * 2)) * size * 0.45 * Math.exp(-tt * 2) : 0;
          return <span key={i} style={{ fontFamily: F, fontWeight: 800, fontSize: size, color: c, opacity: tt > 0 ? 1 : 0, transform: `translateY(${y}px)`, display: 'inline-block' }}>{ch}</span>;
        })}
      </div>
    </div>
  );
};

// 没被灰度到：字一个个往下耷拉、变暗；下面灰度条停在 0%
export const Droop: React.FC<{ text: string; t: number; c: string; size?: number }> = ({ text, t, c, size = 64 }) => {
  if (t < 0) return null;
  const cs = chars(text);
  const appear = clamp(t * 5);
  return (
    <div style={{ opacity: appear }}>
      <div style={{ display: 'inline-flex' }}>
        {cs.map((ch, i) => {
          const d = ease(clamp((t - 0.5 - i * 0.12) / 0.5));
          return <span key={i} style={{ display: 'inline-block', fontFamily: FONT('accent'), fontWeight: 400, fontSize: size, color: c, filter: `brightness(${1 - d * 0.4})`,
            transform: `translateY(${d * size * 0.28}px) rotate(${d * (i % 2 ? 9 : -7)}deg)`, transformOrigin: '50% 0%' }}>{ch}</span>;
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 14 }}>
        <div style={{ width: 300, height: 14, borderRadius: 7, background: 'linear-gradient(90deg,#3A3D44,#8A8F99)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${lerp(30, 0, ease(clamp((t - 0.3) / 0.6)))}%`, background: c }} />
        </div>
        <div style={{ fontFamily: MONO, fontSize: 26, color: K.sub }}>灰度 0%</div>
      </div>
    </div>
  );
};

// 第一时间实测：秒表圈一圈画完，字带速度线冲进来
export const Stopwatch: React.FC<{ text: string; t: number; c: string; size?: number }> = ({ text, t, c, size = 54 }) => {
  if (t < 0) return null;
  const ring = ease(clamp(t / 0.7)), slide = spr(t - 0.15, 10, 6);
  const R = 46, L = 2 * Math.PI * R;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
      <svg width={120} height={130}>
        <rect x={50} y={4} width={20} height={14} rx={4} fill={c} />
        <circle cx={60} cy={72} r={R} fill="none" stroke={K.line} strokeWidth={8} />
        <circle cx={60} cy={72} r={R} fill="none" stroke={c} strokeWidth={8} strokeDasharray={L} strokeDashoffset={L * (1 - ring)} transform="rotate(-90 60 72)" strokeLinecap="round" />
        <line x1={60} y1={72} x2={60 + Math.sin(ring * Math.PI * 2) * 32} y2={72 - Math.cos(ring * Math.PI * 2) * 32} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
      </svg>
      <div style={{ position: 'relative' }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ position: 'absolute', right: '100%', top: size * (0.25 + i * 0.25), width: 90 * (1 - slide) + 10, height: 4, borderRadius: 2, background: c, opacity: (1 - slide) * 0.8, marginRight: 10 }} />)}
        <div style={{ fontFamily: F, fontWeight: 800, fontSize: size, color: K.ink, whiteSpace: 'nowrap', transform: `translateX(${(1 - slide) * 160}px)`, opacity: clamp(slide * 2) }}>
          <span style={{ color: c }}>第一时间</span>{text}
        </div>
      </div>
    </div>
  );
};
