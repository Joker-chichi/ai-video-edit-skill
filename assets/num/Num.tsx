// 通用数字组件（每期复制到工程 src/，和 Type.tsx 放一起）
// 规矩：静态数字一律动起来；不装卡片，靠阴影压住背景；落定那一下带约 6% 回弹，之后只留轻漂浮。
// 时间约定和 Type.tsx 一样：t = 这个组件出现后经过的秒数（<0 不显示），T = 全局秒数（用于漂浮）。
//   Counter   滚动计数（老虎机式逐位滚动 / 平滑两种），带前后缀单位
//   Gauge     半圆仪表盘：指针从 A 甩到 B，中间数字跟着变
//   BarCompare 柱状对比：柱子依次长出、数字跟着涨，最后一根高亮，弧形箭头 + 结论标签
//   Ring      圆环百分比：环填充 + 中心计数
//   Stepper   阶梯递增：大数字按时间点一格格跳（1→3→4 位），旁边的点一颗颗弹出
//   CellGrid  格子填充：总数里亮几格（40 小时里 17 小时），配百分比
import React from 'react';
import { FONT, outCubic, outBack } from './Type';

export const NC = { ink: '#E6E9EE', sub: '#81858D', dim: 'rgba(255,255,255,0.10)', ice: '#8FA9CC', gold: '#E8B34A', green: '#5FB257', red: '#E5484D', claude: '#D97757' };
const SHADOW = '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)';
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
// 数到终点时轻轻一弹（约 6%），只弹一次
const landPop = (t: number, end: number) => { const u = t - end; return u < 0 || u > 0.5 ? 1 : 1 + 0.06 * Math.sin((u / 0.5) * Math.PI) * (1 - u / 0.5); };
const fmt = (v: number, dec: number, sep: boolean) => { const s = v.toFixed(dec); if (!sep) return s; const [i, d] = s.split('.'); return i!.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : ''); };
// 数字进度：先快后慢，最后 15% 放慢让人看清
const countP = (t: number, dur: number) => outCubic(t / dur);

// ── 滚动计数 ──
export const Counter: React.FC<{
  to: number; from?: number; t: number; dur?: number; size?: number; color?: string; dec?: number; sep?: boolean;
  prefix?: string; unit?: string; unitColor?: string; mode?: 'roll' | 'smooth'; T?: number; float?: number; style?: React.CSSProperties;
}> = ({ to, from = 0, t, dur = 1.2, size = 120, color = NC.ink, dec = 0, sep = true, prefix = '', unit = '', unitColor, mode = 'roll', T = 0, float = 3, style }) => {
  if (t < -0.01) return null;
  const v = lerp(from, to, countP(t, dur));
  const appear = outBack(t / 0.35);
  const wrap: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'baseline', fontFamily: FONT('title'), fontWeight: 700, fontSize: size, color, lineHeight: 1, textShadow: SHADOW,
    fontVariantNumeric: 'tabular-nums', opacity: cl(t / 0.15), transform: `translateY(${(1 - appear) * size * 0.3 + Math.sin(T * 1.3) * float}px) scale(${landPop(t, dur)})`,
    transformOrigin: 'left bottom', ...style,
  };
  const unitEl = unit ? <span style={{ fontSize: size * 0.42, marginLeft: size * 0.08, color: unitColor ?? color, fontFamily: FONT('info') }}>{unit}</span> : null;
  if (mode === 'smooth') return <div style={wrap}>{prefix}{fmt(v, dec, sep)}{unitEl}</div>;
  return <div style={wrap}>{prefix}<Odometer v={v} digits={fmt(to, dec, sep)} dec={dec} size={size} />{unitEl}</div>;
};

// 老虎机：每一位是一条 0–9 的竖带，低位转满一圈时高位跟着进一格
const Odometer: React.FC<{ v: number; digits: string; dec: number; size: number }> = ({ v, digits, dec, size }) => {
  const scaled = v * Math.pow(10, dec);
  const chars = Array.from(digits);
  let place = chars.filter((c) => /\d/.test(c)).length - 1;
  const lh = size * 1.0;
  return (
    <span style={{ display: 'inline-flex' }}>
      {chars.map((c, i) => {
        if (!/\d/.test(c)) return <span key={i} style={{ width: c === ',' ? size * 0.28 : size * 0.3, textAlign: 'center' }}>{c}</span>;
        const p = place--;
        const unitV = Math.pow(10, p);
        const whole = Math.floor(scaled / unitV);
        const lower = scaled - whole * unitV; // 低位余数
        const carry = p === 0 ? scaled - Math.floor(scaled) : cl(lower - (unitV - 1));
        const off = (whole % 10) + carry;
        const leading = whole === 0 && p > 0 && carry === 0; // 还没进到这一位：不显示前导 0
        return (
          <span key={i} style={{ display: 'inline-block', height: lh, overflow: 'hidden', width: size * 0.62, opacity: leading ? 0.18 : 1 }}>
            <span style={{ display: 'flex', flexDirection: 'column', transform: `translateY(${-off * lh}px)` }}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, k) => <span key={k} style={{ height: lh, lineHeight: `${lh}px`, textAlign: 'center' }}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
};

// ── 半圆仪表盘 ──
export const Gauge: React.FC<{
  from: number; to: number; t: number; swingAt?: number; max?: number; size?: number; label?: string;
  zones?: string[]; T?: number;
}> = ({ from, to, t, swingAt = 0.6, max = 100, size = 420, label = '', zones = [NC.green, NC.gold, NC.red], T = 0 }) => {
  if (t < -0.01) return null;
  const R = size / 2 - 18, cx = size / 2, cy = size / 2 + 10;
  const appear = outCubic(t / 0.5);
  // 指针：先停在 from，swingAt 秒后甩到 to，带回弹（主动作）
  const sw = t - swingAt;
  const p = sw < 0 ? 0 : outBack(sw / 0.7, 1.2);
  const val = lerp(from, to, p);
  const ang = -180 + (cl(val / max, -0.02, 1.02) * 180) * appear;
  const arc = (a0: number, a1: number, r: number) => {
    const pt = (a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const seg = 180 / zones.length;
  const shown = Math.round(sw < 0 ? from : val);
  return (
    <div style={{ position: 'relative', width: size, height: size * 0.68, transform: `translateY(${Math.sin(T * 1.1) * 3}px)` }}>
      <svg width={size} height={size * 0.68} style={{ overflow: 'visible', filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.6))' }}>
        <path d={arc(-180, 0, R)} stroke={NC.dim} strokeWidth={20} fill="none" strokeLinecap="round" />
        {zones.map((c, i) => (
          <path key={i} d={arc(-180 + i * seg + 2, -180 + (i + 1) * seg - 2, R)} stroke={c} strokeWidth={20} fill="none" strokeLinecap="round"
            strokeDasharray={1000} strokeDashoffset={1000 - 1000 * cl(appear * zones.length - i)} opacity={0.9} pathLength={1000} />
        ))}
        {Array.from({ length: 11 }).map((_, i) => {
          const a = ((-180 + i * 18) * Math.PI) / 180;
          return <line key={i} x1={cx + (R - 26) * Math.cos(a)} y1={cy + (R - 26) * Math.sin(a)} x2={cx + (R - 38) * Math.cos(a)} y2={cy + (R - 38) * Math.sin(a)} stroke="rgba(255,255,255,0.35)" strokeWidth={2} opacity={appear} />;
        })}
        <g transform={`rotate(${ang} ${cx} ${cy})`}>
          <line x1={cx} y1={cy} x2={cx + R - 34} y2={cy} stroke={NC.ink} strokeWidth={7} strokeLinecap="round" />
        </g>
        <circle cx={cx} cy={cy} r={14} fill={NC.ink} />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: cy - size * 0.36, textAlign: 'center', fontFamily: FONT('title'), fontSize: size * 0.2, color: NC.ink, textShadow: SHADOW, fontVariantNumeric: 'tabular-nums',
        transform: `scale(${landPop(t, swingAt + 0.7)})` }}>{shown}</div>
      {label ? <div style={{ position: 'absolute', left: 0, right: 0, top: cy + 22, textAlign: 'center', fontFamily: FONT('info'), fontWeight: 700, fontSize: size * 0.07, color: NC.sub, opacity: appear }}>{label}</div> : null}
    </div>
  );
};

// ── 柱状对比 ──
export type Bar = { v: number; label: string; color?: string; unit?: string };
export const BarCompare: React.FC<{
  bars: Bar[]; t: number; max?: number; h?: number; barW?: number; gapX?: number; stagger?: number; grow?: number;
  tag?: string; tagAt?: number; tagColor?: string; hi?: string; T?: number;
}> = ({ bars, t, max, h = 360, barW = 120, gapX = 90, stagger = 0.5, grow = 0.8, tag, tagAt, tagColor = NC.gold, hi = NC.gold, T = 0 }) => {
  if (t < -0.01) return null;
  const top = max ?? Math.max(...bars.map((b) => b.v)) * 1.12;
  const W = bars.length * barW + (bars.length - 1) * gapX;
  const base = outCubic(t / 0.4);
  const tops: [number, number][] = [];
  const last = bars.length - 1;
  const tagT = tagAt ?? last * stagger + grow + 0.2;
  const tp = outCubic((t - tagT) / 0.6);
  return (
    <div style={{ position: 'relative', width: W, height: h + 70 }}>
      {/* 基线：从左往右画出来，不装框 */}
      <div style={{ position: 'absolute', left: -30, top: h, width: (W + 60) * base, height: 2, background: 'rgba(255,255,255,0.25)' }} />
      {bars.map((b, i) => {
        const bt = t - i * stagger;
        const p = bt < 0 ? 0 : outBack(bt / grow, 0.9);
        const bh = (h * b.v) / top * p;
        const x = i * (barW + gapX);
        const c = b.color ?? (i === last ? hi : 'rgba(230,233,238,0.28)');
        tops.push([x + barW / 2, h - bh]);
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: x, top: h - bh, width: barW, height: bh, background: c, borderRadius: '10px 10px 2px 2px',
              boxShadow: i === last ? `0 0 40px ${c}55` : 'none' }} />
            {bt > 0 ? (
              <div style={{ position: 'absolute', left: x - 40, width: barW + 80, top: h - bh - 74, textAlign: 'center', transform: `translateY(${Math.sin(T * 1.2 + i) * 2}px)` }}>
                <Counter to={b.v} t={bt} dur={grow} size={i === last ? 64 : 52} color={i === last ? NC.ink : NC.sub} unit={b.unit} mode="smooth" sep={false} float={0} />
              </div>
            ) : null}
            <div style={{ position: 'absolute', left: x - 40, width: barW + 80, top: h + 16, textAlign: 'center', fontFamily: FONT('info'), fontWeight: 700, fontSize: 26, color: NC.sub, opacity: cl(base * 2 - i * 0.3) }}>{b.label}</div>
          </React.Fragment>
        );
      })}
      {/* 结论：从第一根顶上画一条弧形箭头到最后一根，再弹出标签 */}
      {tag && tops.length > 1 && t > tagT ? (() => {
        const [x0, y0] = tops[0]!, [x1, y1] = tops[last]!;
        const ya = y0 - 80, yb = y1 - 90;
        const d = `M ${x0} ${ya} C ${x0} ${Math.min(ya, yb) - 120}, ${x1} ${Math.min(ya, yb) - 120}, ${x1} ${yb}`;
        return (
          <>
            <svg width={W} height={h} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
              <path d={d} pathLength={1} stroke={tagColor} strokeWidth={4} fill="none" strokeDasharray="1" strokeDashoffset={1 - tp} strokeLinecap="round" />
              {tp > 0.95 ? <path d={`M ${x1 - 12} ${yb - 16} L ${x1} ${yb} L ${x1 + 12} ${yb - 16}`} stroke={tagColor} strokeWidth={4} fill="none" strokeLinecap="round" /> : null}
            </svg>
            <div style={{ position: 'absolute', left: (x0 + x1) / 2, top: Math.min(ya, yb) - 150, transform: `translate(-50%,0) rotate(-4deg) scale(${outBack((t - tagT - 0.4) / 0.4)})`,
              fontFamily: FONT('accent'), fontSize: 46, color: tagColor, textShadow: SHADOW, whiteSpace: 'nowrap' }}>{tag}</div>
          </>
        );
      })() : null}
    </div>
  );
};

// ── 圆环百分比 ──
export const Ring: React.FC<{ pct: number; t: number; dur?: number; size?: number; color?: string; label?: string; stroke?: number; T?: number }> = ({ pct, t, dur = 1.2, size = 300, color = NC.ice, label, stroke = 18, T = 0 }) => {
  if (t < -0.01) return null;
  const p = countP(t, dur);
  const r = size / 2 - stroke;
  return (
    <div style={{ position: 'relative', width: size, height: size, transform: `scale(${outBack(t / 0.4) * landPop(t, dur)}) translateY(${Math.sin(T * 1.2) * 3}px)` }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', filter: `drop-shadow(0 0 18px ${color}44)` }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={NC.dim} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - pct * p} strokeLinecap="round" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: FONT('title'), fontSize: size * 0.28, color: NC.ink, textShadow: SHADOW, fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(pct * p)}<span style={{ fontSize: size * 0.12 }}>%</span>
        </div>
        {label ? <div style={{ fontFamily: FONT('info'), fontWeight: 700, fontSize: size * 0.08, color: NC.sub, marginTop: 4 }}>{label}</div> : null}
      </div>
    </div>
  );
};

// ── 阶梯递增：steps = [[第几秒, 数值], ...]，第一个时间一般是 0 ──
export const Stepper: React.FC<{
  steps: [number, number][]; t: number; size?: number; color?: string; unit?: string; label?: string; dots?: boolean; dotColors?: string[]; T?: number;
}> = ({ steps, t, size = 200, color = NC.ink, unit = '', label = '', dots = true, dotColors = [NC.ice, NC.claude, NC.green, NC.gold, '#9B72CB'], T = 0 }) => {
  if (t < -0.01) return null;
  let i = 0;
  while (i + 1 < steps.length && t >= steps[i + 1]![0]) i++;
  const [ti, cur] = steps[i]!;
  const prev = i > 0 ? steps[i - 1]![1] : null;
  const k = cl((t - ti) / 0.35); // 换数字的过程
  const pop = outBack((t - ti) / 0.45);
  const maxV = Math.max(...steps.map((s) => s[1]));
  const num = (v: number, y: number, o: number, s: number) => (
    <span style={{ position: 'absolute', left: 0, bottom: 0, transform: `translateY(${y}px) scale(${s})`, transformOrigin: 'left bottom', opacity: o }}>{v}</span>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: size * 0.12, transform: `translateY(${Math.sin(T * 1.3) * 3}px)` }}>
      <div style={{ position: 'relative', width: size * 0.62 * String(maxV).length, height: size, fontFamily: FONT('title'), fontSize: size, color, lineHeight: 1, textShadow: SHADOW, fontVariantNumeric: 'tabular-nums' }}>
        {prev !== null && k < 1 ? num(prev, -k * size * 0.6, 1 - k, 1) : null}
        {num(cur, (1 - k) * size * 0.6, k > 0 || i === 0 ? cl(i === 0 ? t / 0.2 : k) : 0, i === 0 ? outBack(t / 0.4) : pop)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: size * 0.08 }}>
        {unit || label ? <div style={{ fontFamily: FONT('info'), fontWeight: 700, fontSize: size * 0.2, color: NC.sub, textShadow: SHADOW }}>{label}{unit}</div> : null}
        {dots ? (
          <div style={{ display: 'flex', gap: 12 }}>
            {Array.from({ length: cur }).map((_, d) => {
              const born = steps.find((s) => s[1] > d)?.[0] ?? 0; // 第 d 颗在哪一步出现
              const bp = outBack((t - born - d * 0.08) / 0.4);
              return <div key={d} style={{ width: size * 0.16, height: size * 0.16, borderRadius: '50%', background: dotColors[d % dotColors.length], transform: `scale(${cl(bp, 0, 2)})`, boxShadow: '0 4px 14px rgba(0,0,0,0.5)' }} />;
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
};

// ── 格子填充：total 格里亮 lit 格，逐格点亮，最后弹出百分比 ──
export const CellGrid: React.FC<{
  total: number; lit: number; t: number; cols?: number; cell?: number; gap?: number; color?: string; dur?: number; caption?: string; T?: number;
}> = ({ total, lit, t, cols = 10, cell = 46, gap = 10, color = NC.gold, dur = 1.4, caption, T = 0 }) => {
  if (t < -0.01) return null;
  const rows = Math.ceil(total / cols);
  const W = cols * cell + (cols - 1) * gap;
  const shownLit = lit * countP(t - 0.3, dur);
  const done = t > 0.3 + dur;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 60, transform: `translateY(${Math.sin(T * 1.2) * 3}px)` }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gap, width: W }}>
        {Array.from({ length: rows * cols }).map((_, i) => {
          if (i >= total) return <div key={i} />;
          const appear = outCubic((t - (i % cols) * 0.012 - Math.floor(i / cols) * 0.04) / 0.3);
          const on = i < shownLit;
          return <div key={i} style={{ width: cell, height: cell, borderRadius: 8, background: on ? color : NC.dim, opacity: appear,
            boxShadow: on ? `0 0 16px ${color}55` : 'none', transform: `scale(${on && i > shownLit - 1.5 ? 1.08 : 1})` }} />;
        })}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Counter to={Math.round((lit / total) * 100)} t={t - 0.3} dur={dur} size={130} unit="%" color={NC.ink} mode="smooth" float={0} />
        <div style={{ fontFamily: FONT('code'), fontSize: 30, color: done ? color : NC.sub, opacity: cl((t - 0.3) / 0.3) }}>{Math.round(shownLit)} / {total}{caption ? ` ${caption}` : ''}</div>
      </div>
    </div>
  );
};
