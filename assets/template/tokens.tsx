// 设计规范：冷色暗底 + 平铺水印 + 收敛动效
import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import '@fontsource/inter/500.css';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-sc/700.css';
import '@fontsource/jetbrains-mono/500.css';

// 水印文字改成你自己的账号名
export const WATERMARK = 'your-name';

export const K = {
  bg: '#0A0B0E',
  ink: '#E6E9EE',
  sub: '#81858D',
  line: 'rgba(255,255,255,0.09)',
  card: '#16181C',
  card2: '#1C1F24',
  acc: '#8FA9CC', // 冰川蓝
  accRgb: '143,169,204',
  light: '#E8ECF1', // 焦点卡底色
  dark: '#121212',
};
export const F = '"Inter","Noto Sans SC",system-ui,sans-serif';
export const MONO = '"JetBrains Mono","Noto Sans SC",monospace';

// 收敛版弹簧：几乎不回弹
export const useSpring = (startFrame: number, durFrames = 18) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - startFrame, fps, durationInFrames: durFrames, config: { damping: 22, stiffness: 140, mass: 0.9 } });
};
// 灵动弹簧：约 6% 回弹，只用在“正在发生”的那个动作上
export const usePop = (startFrame: number) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - startFrame, fps, config: { damping: 11, stiffness: 150, mass: 0.8 } });
};
// 轻漂浮
export const floatY = (f: number, amp = 8, periodF = 96, phase = 0) => amp * Math.sin((f / periodF + phase) * Math.PI * 2);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };

// 面板材质：顶部 1px 高光 + 内渐变 + 长软阴影
export const panelStyle = (fill = K.card, radius = 28): React.CSSProperties => ({
  background: `linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0) 40%), ${fill}`,
  borderRadius: radius,
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 30px 80px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.05)',
});

// 背景：暗底 + 静态平铺水印（只随镜头动，组件自己不动）
export const BrandBg: React.FC<{ children?: React.ReactNode; drift?: { x: number; y: number } }> = ({ children, drift = { x: 0, y: 0 } }) => {
  const rows = [];
  for (let r = 0; r < 26; r++) {
    rows.push(
      <div key={r} style={{ whiteSpace: 'nowrap', height: 110, lineHeight: '110px', marginLeft: r % 2 ? -150 : 0 }}>
        {Array.from({ length: 16 }).map((_, i) => (
          <span key={i} style={{ display: 'inline-block', width: 300 }}>{WATERMARK}</span>
        ))}
      </div>,
    );
  }
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 90% at 50% 40%, #101217 0%, ${K.bg} 70%)`, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute', left: -900, top: -800, width: 3800,
          transform: `translate(${drift.x}px, ${drift.y}px) rotate(-10.3deg)`,
          fontFamily: 'Inter', fontWeight: 700, fontSize: 64, color: '#fff', opacity: 0.032, filter: 'blur(1px)',
        }}
      >
        {rows}
      </div>
      {children}
    </AbsoluteFill>
  );
};

// 平面光标（冰川白），点击时轻压
export const Cursor: React.FC<{ x: number; y: number; press?: number }> = ({ x, y, press = 0 }) => (
  <svg width={44} height={44} viewBox="0 0 24 24"
    style={{ position: 'absolute', left: x, top: y, transform: `scale(${1 - press * 0.15})`, transformOrigin: '4px 3px', filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.5))' }}>
    <path d="M4 3 L19 11.5 L12 13 L9 20 Z" fill={K.light} stroke="#0A0B0E" strokeWidth={1.2} strokeLinejoin="round" />
  </svg>
);
