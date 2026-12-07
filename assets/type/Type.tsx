// 通用文字系统（每期复制到工程 src/ 下，字体复制到 public/fonts/）
// 角色分工：info 说明 / title 标题·关键词·数字 / accent 情绪·高潮（每期可换） / code 代码
// 进场词汇：Reveal 遮罩显现（普通字） · Emph 错开出现 + 荧光笔（强调） · Mixed 大小穿插的一句话
// 高潮强动作每期自己写，全片只用 1–2 次。默认不加框；字出场后保留轻微漂浮。
import React from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';

// ── 每期改这里：点缀字体 ──
export const TYPE_CONFIG = { accent: 'KuaiLe' as 'KuaiLe' | 'DaKai' };

const FACES: [string, string][] = [
  ['ShuHei', 'fonts/AlimamaShuHeiTi-Bold.woff2'], // 阿里妈妈数黑体：标题 / 关键词 / 数字
  ['DaKai', 'fonts/AlimamaDongFangDaKai-Regular.woff2'], // 阿里妈妈东方大楷：书法点缀
  ['KuaiLe', 'fonts/ZCOOLKuaiLe-Regular.ttf'], // 站酷快乐体：手写点缀（默认）
];
if (typeof window !== 'undefined' && typeof FontFace !== 'undefined') {
  const h = delayRender('type fonts');
  // 长片渲染时偶尔有标签页的字体请求一直不返回，会卡死整个渲染；20 秒没加载完就先放行（用后备字体）
  const giveUp = new Promise<void>((res) => setTimeout(() => { console.warn('字体 20 秒未加载完，先用后备字体'); res(); }, 20000));
  Promise.race([Promise.all(FACES.map(([n, u]) => new FontFace(n, `url(${staticFile(u)})`).load().then((f) => { document.fonts.add(f); }))), giveUp])
    .then(() => continueRender(h))
    .catch((e) => { console.error('字体加载失败', e); continueRender(h); });
}

export type Role = 'info' | 'title' | 'accent' | 'code';
export const FONT = (r: Role) => ({
  info: '"Noto Sans SC","Inter",system-ui,sans-serif',
  title: '"ShuHei","Noto Sans SC",sans-serif',
  accent: `"${TYPE_CONFIG.accent}","ShuHei","Noto Sans SC",sans-serif`,
  code: '"JetBrains Mono","Noto Sans SC",monospace',
}[r]);
const WEIGHT: Record<Role, number> = { info: 700, title: 700, accent: 400, code: 500 };

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const outCubic = (x: number) => 1 - Math.pow(1 - cl(x), 3);
export const outBack = (x: number, s = 1.6) => { const u = cl(x) - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
const units = (s: string, by: 'char' | 'word' | 'none') => (by === 'none' ? [s] : by === 'word' ? s.split(/(\s+)/).filter((x) => x.length) : Array.from(s));
const SHADOW = '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)';

// 遮罩显现：每个单元从一条看不见的线下面升上来；之后轻微漂浮
export const Reveal: React.FC<{
  text: string; t: number; size?: number; role?: Role; color?: string; tilt?: number; by?: 'char' | 'word' | 'none';
  dur?: number; gap?: number; T?: number; float?: number; style?: React.CSSProperties;
}> = ({ text, t, size = 36, role = 'info', color = '#E6E9EE', tilt = 0, by = 'char', dur = 0.45, gap = 0.035, T = 0, float = 3, style }) => {
  if (t < -0.01) return null;
  const us = units(text, by);
  return (
    <div style={{ display: 'inline-flex', flexWrap: 'nowrap', whiteSpace: 'pre', fontFamily: FONT(role), fontWeight: WEIGHT[role], fontSize: size, color, lineHeight: 1.18,
      transform: `rotate(${tilt}deg) translateY(${Math.sin(T * 1.3) * float}px)`, transformOrigin: 'left center', ...style }}>
      {us.map((u, i) => {
        const p = outCubic((t - i * gap) / dur);
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', paddingBottom: size * 0.08, marginBottom: -size * 0.08 }}>
            <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 115}%)`, textShadow: SHADOW }}>{u}</span>
          </span>
        );
      })}
    </div>
  );
};

// 强调：字错开弹起 + 荧光笔从左往右刷过下半部；之后轻微呼吸
export const Emph: React.FC<{
  text: string; t: number; size?: number; role?: Role; color?: string; mark?: string; tilt?: number; T?: number; gap?: number;
}> = ({ text, t, size = 60, role = 'title', color = '#FFFFFF', mark = '#D97757', tilt = -3, T = 0, gap = 0.05 }) => {
  if (t < -0.01) return null;
  const cs = Array.from(text);
  const swipe = outCubic((t - 0.05 - cs.length * gap * 0.5) / 0.4);
  const breathe = 1 + 0.012 * Math.sin(T * 2.2);
  return (
    <div style={{ position: 'relative', display: 'inline-block', transform: `rotate(${tilt}deg) scale(${breathe})`, transformOrigin: 'left center' }}>
      <div style={{ position: 'absolute', left: -size * 0.12, right: -size * 0.12, bottom: size * 0.06, height: size * 0.46, background: mark, opacity: 0.85, borderRadius: size * 0.08,
        transform: `scaleX(${swipe}) skewX(-8deg)`, transformOrigin: 'left center' }} />
      <div style={{ position: 'relative', display: 'inline-flex', whiteSpace: 'pre', fontFamily: FONT(role), fontWeight: WEIGHT[role], fontSize: size, color, lineHeight: 1.15 }}>
        {cs.map((ch, i) => {
          const p = (t - i * gap) / 0.38;
          return <span key={i} style={{ display: 'inline-block', opacity: cl(p * 3), transform: `translateY(${(1 - outBack(p)) * size * 0.6}px)`, textShadow: SHADOW }}>{ch}</span>;
        })}
      </div>
    </div>
  );
};

// 大小穿插的一句话：parts 依次显现，基线对齐；大字带一点回弹
export type Part = { text: string; scale?: number; color?: string; role?: Role; dy?: number };
export const Mixed: React.FC<{ parts: Part[]; t: number; size?: number; tilt?: number; T?: number; gap?: number }> = ({ parts, t, size = 48, tilt = -2, T = 0, gap = 0.12 }) => {
  if (t < -0.01) return null;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: size * 0.18, transform: `rotate(${tilt}deg) translateY(${Math.sin(T * 1.3) * 3}px)`, transformOrigin: 'left center' }}>
      {parts.map((p, i) => {
        const tt = t - i * gap, sc = p.scale ?? 1, big = sc > 1.2;
        const k = big ? outBack(tt / 0.42) : outCubic(tt / 0.4);
        return (
          <span key={i} style={{ display: 'inline-block', overflow: big ? 'visible' : 'hidden', transform: `translateY(${p.dy ?? 0}px)` }}>
            <span style={{ display: 'inline-block', fontFamily: FONT(p.role ?? (big ? 'title' : 'info')), fontWeight: WEIGHT[p.role ?? (big ? 'title' : 'info')], fontSize: size * sc, color: p.color ?? '#E6E9EE',
              lineHeight: 1.1, whiteSpace: 'pre', opacity: cl(tt * 6), transform: big ? `scale(${k})` : `translateY(${(1 - k) * 110}%)`, transformOrigin: '50% 80%', textShadow: SHADOW }}>{p.text}</span>
          </span>
        );
      })}
    </div>
  );
};
