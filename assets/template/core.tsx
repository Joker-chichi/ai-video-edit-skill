// 模板：PIECES（剪辑表）、FACE_X（人脸横向位置）每期按新口播重写；其余组件直接用。
// 公共件：剪辑表（插原片、拉长分析间隔）、3D 舞台、人物、字幕、标注
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { F, K, MONO, clamp, ease, lerp, usePop } from './tokens';
import { FONT, Role, outBack, outCubic } from './Type';

// 按进度 p（0→1）做遮罩显现：每个字从线下升上来；big=true 时带回弹
export const MaskText: React.FC<{ text: string; p: number; size?: number; role?: Role; color?: string; grad?: string; tilt?: number; big?: boolean }> = ({ text, p, size = 36, role = 'info', color = K.ink, grad, tilt = 0, big = false }) => {
  const cs = Array.from(text), n = cs.length;
  return (
    <div style={{ display: 'inline-flex', whiteSpace: 'pre', fontFamily: FONT(role), fontWeight: role === 'accent' ? 400 : 700, fontSize: size, color, lineHeight: 1.15, transform: `rotate(${tilt}deg)`, transformOrigin: 'left center' }}>
      {cs.map((ch, i) => {
        const q = clamp(p * (1 + n * 0.06) - i * 0.06);
        const k = big ? outBack(q) : outCubic(q);
        return (
          <span key={i} style={{ display: 'inline-block', overflow: big ? 'visible' : 'hidden', paddingBottom: size * 0.1, marginBottom: -size * 0.1 }}>
            <span style={{ display: 'inline-block', transform: big ? `translateY(${(1 - k) * size * 0.8}px)` : `translateY(${(1 - k) * 115}%)`, opacity: big ? clamp(q * 4) : 1,
              textShadow: grad ? undefined : '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)',
              ...(grad ? { backgroundImage: grad, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', filter: 'drop-shadow(0 4px 18px rgba(0,0,0,0.6))' } : {}) }}>{ch}</span>
          </span>
        );
      })}
    </div>
  );
};

export const S = (sec: number) => Math.round(sec * 30);

// ── 剪辑表：talk = 口播原片 [s,e]（秒）；orig = 原动画 jjk.mp4 [s,e]；gap = 插入的展示间隔 ──
export type Piece = { k: 'talk'; s: number; e: number } | { k: 'orig'; s: number; e: number } | { k: 'gap'; d: number; id: string };
export const PIECES: Piece[] = [
  { k: 'talk', s: 0, e: 6.3 },
  { k: 'orig', s: 0, e: 114.0 },
  { k: 'talk', s: 6.3, e: 40.15 },
  { k: 'gap', d: 2.6, id: 'g1' },
  { k: 'talk', s: 40.15, e: 49.15 },
  { k: 'gap', d: 2.4, id: 'g2' },
  { k: 'talk', s: 49.15, e: 61.32 },
  { k: 'gap', d: 2.8, id: 'g3' },
  { k: 'talk', s: 61.32, e: 73.9 },
  { k: 'gap', d: 2.8, id: 'g4' },
  { k: 'talk', s: 73.9, e: 81.95 },
  { k: 'gap', d: 3.2, id: 'g5' },
  { k: 'talk', s: 81.95, e: 96.13 },
];
const len = (p: Piece) => (p.k === 'gap' ? p.d : p.e - p.s);
export const STARTS: number[] = (() => { const r: number[] = []; let acc = 0; for (const p of PIECES) { r.push(acc); acc += len(p); } return r; })();
export const TOTAL = STARTS[STARTS.length - 1]! + len(PIECES[PIECES.length - 1]!);
// 口播秒 → 成片秒
export const o = (src: number) => {
  for (let i = PIECES.length - 1; i >= 0; i--) {
    const p = PIECES[i]!;
    if (p.k === 'talk' && src >= p.s) return STARTS[i]! + Math.min(src, p.e) - p.s;
  }
  return src;
};
export const gapAt = (id: string) => { const i = PIECES.findIndex((p) => p.k === 'gap' && p.id === id); return { a: STARTS[i]!, d: (PIECES[i] as { d: number }).d }; };
export const ORIG = (() => { const i = PIECES.findIndex((p) => p.k === 'orig'); const p = PIECES[i] as { s: number; e: number }; return { a: STARTS[i]!, s: p.s, e: p.e, d: p.e - p.s }; })();
// 成片秒 → 当前片段（talk 时给出口播秒）
export const at = (T: number) => {
  for (let i = PIECES.length - 1; i >= 0; i--) {
    if (T >= STARTS[i]!) { const p = PIECES[i]!; return { p, src: p.k === 'talk' ? p.s + (T - STARTS[i]!) : null, local: T - STARTS[i]! }; }
  }
  return { p: PIECES[0]!, src: 0, local: 0 };
};

// 场景时间：out0 = 场景在成片里的起点
export const useT = (out0: number) => out0 + useCurrentFrame() / 30;
export const usePopAt = (out0: number, x: number) => usePop(S(x - out0));
export const kf = (t: number, keys: [number, number][]) => {
  if (t <= keys[0]![0]) return keys[0]![1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i]!, [t0, v0] = keys[i - 1]!;
    if (t <= t1) return lerp(v0, v1, ease((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1]![1];
};

// ── 3D 舞台 ──
export type Cam = { x: number; y: number; z: number; ry: number; rx: number };
export const Stage: React.FC<{ cam: Cam; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill style={{ perspective: 1800, perspectiveOrigin: '50% 45%' }}>
    <div style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d',
      transform: `translateZ(${cam.z}px) rotateX(${cam.rx}deg) rotateY(${cam.ry}deg) translate3d(${-cam.x}px, ${-cam.y}px, 0)` }}>
      {children}
    </div>
  </AbsoluteFill>
);
export const Obj: React.FC<{ x: number; y: number; z: number; w: number; h: number; ry?: number; rx?: number; rz?: number; s?: number; o?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, z, w, h, ry = 0, rx = 0, rz = 0, s = 1, o = 1, children, style }) => (
  <div style={{ position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, opacity: clamp(o), transformStyle: 'preserve-3d',
    transform: `translate3d(${x}px, ${y}px, ${z}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${s})`, ...style }}>{children}</div>
);

// ── 真人：按成片时间找口播帧（插入间隔里停在上一帧，此时人物不出现）──
// 按当前所在的口播片段直接播放（插入间隔里继续往后播，此时人物已隐去）
const AV: React.FC<{ out0: number; style: React.CSSProperties }> = ({ out0, style }) => {
  const T = useT(out0);
  let idx = PIECES.findIndex((p) => p.k === 'talk');
  PIECES.forEach((p, i) => { if (p.k === 'talk' && STARTS[i]! <= T + 1e-6) idx = i; });
  const p = PIECES[idx] as { s: number; e: number };
  const rel = Math.round((STARTS[idx]! - out0) * 30); // 片段起点相对场景起点（帧）
  const from = Math.max(0, rel), startFrom = S(p.s) + Math.max(0, -rel);
  return (
    <Sequence key={idx} from={from} layout="none">
      <OffthreadVideo src={staticFile('a.mp4')} startFrom={startFrom} muted style={style} />
    </Sequence>
  );
};
export const TONE = 'saturate(0.86) brightness(0.95)';
export const FACE_X = 0.6; // 示例：人脸中心约在横向 60%，每期抽一帧重量
// 人物卡：只缩小不放大，按人脸居中裁切
export const PersonCard: React.FC<{ out0: number; w: number; h: number; cx?: number; radius?: number }> = ({ out0, w, h, cx = FACE_X, radius = 26 }) => {
  const s = h / 1080, vw = 1920 * s;
  const left = Math.min(0, Math.max(w - vw, w / 2 - cx * vw));
  return (
    <div style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden', position: 'relative', background: '#000', boxShadow: '0 40px 100px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.07)' }}>
      <AV out0={out0} style={{ position: 'absolute', top: 0, left, width: vw, height: h, filter: TONE }} />
    </div>
  );
};
// 人物整幅（人在右，左半边渐隐进暗底）
export const PersonFull: React.FC<{ out0: number; fade?: string }> = ({ out0, fade = 'linear-gradient(90deg, transparent 18%, rgba(0,0,0,0.5) 34%, #000 50%)' }) => (
  <div style={{ width: '100%', height: '100%', WebkitMaskImage: fade, maskImage: fade }}>
    <AV out0={out0} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: TONE }} />
  </div>
);

// ── 字幕（成片时间）──
export type Sub = [number, number, string];
// 字幕 56px（≥5% 帧高，shotcraft Q11：手机上看 1080p，44px 偏小）；深色底保证对比度，白字不压浅底
export const Subtitles: React.FC<{ subs: Sub[] }> = ({ subs }) => {
  const T = useCurrentFrame() / 30;
  const cur = subs.find(([a, b]) => T >= a && T < b + 0.05);
  if (!cur) return null;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 58, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div style={{ fontFamily: F, fontSize: 56, fontWeight: 500, color: '#fff', background: 'rgba(10,11,14,0.72)', padding: '10px 30px', borderRadius: 16, letterSpacing: 1 }}>{cur[2]}</div>
    </div>
  );
};

// ── 素材 ──
export const Pic: React.FC<{ src: string; w: number; h: number; radius?: number; children?: React.ReactNode; fit?: 'cover' | 'contain'; style?: React.CSSProperties }> = ({ src, w, h, radius = 18, children, fit = 'cover', style }) => (
  <div style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden', position: 'relative', background: '#000', boxShadow: '0 40px 100px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)', ...style }}>
    <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: fit }} />
    {children}
  </div>
);
// 原动画片段（静音）；from = jjk.mp4 的秒
export const Clip: React.FC<{ from: number; w: number; h?: number; radius?: number; children?: React.ReactNode }> = ({ from, w, h = (w * 9) / 16, radius = 18, children }) => (
  <div style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden', position: 'relative', background: '#000', boxShadow: '0 40px 100px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)' }}>
    <OffthreadVideo src={staticFile('jjk.mp4')} startFrom={S(from)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    {children}
  </div>
);
// 叠在 16:9 素材上的标注层（坐标用原图 1920×1080）
export const Over: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>{children}</svg>
);

// ── 浮字 / 印章 / 代码签 / 手绘下划线 ──
export const Underline: React.FC<{ p: number; w: number; c: string }> = ({ p, w, c }) => (
  <svg width={w} height={30} style={{ display: 'block', marginTop: 4 }}>
    <path d={`M4 18 Q ${w * 0.3} 6 ${w * 0.55} 16 T ${w - 6} 12`} stroke={c} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={w * 1.2} strokeDashoffset={w * 1.2 * (1 - clamp(p))} />
  </svg>
);
export const Stamp: React.FC<{ text: string; c: string; p: number; size?: number; rot?: number }> = ({ text, c, p, size = 64, rot = -8 }) => (
  <div style={{ display: 'inline-block', padding: '10px 26px', border: `6px solid ${c}`, borderRadius: 16, color: c, fontFamily: F, fontWeight: 700, fontSize: size, letterSpacing: 4,
    opacity: clamp(p * 3), transform: `rotate(${rot}deg) scale(${lerp(1.8, 1, clamp(p))})`, boxShadow: `0 0 40px ${c}33`, background: 'rgba(10,11,14,0.55)', whiteSpace: 'nowrap' }}>{text}</div>
);
export const Code: React.FC<{ text: string; p?: number; c?: string; size?: number }> = ({ text, p = 1, c = K.acc, size = 28 }) => {
  const n = Math.round(text.length * clamp(p * 1.6));
  return (
    <div style={{ display: 'inline-block', fontFamily: MONO, fontSize: size, color: c, padding: '10px 18px', borderRadius: 12, background: 'rgba(10,11,14,0.78)', boxShadow: `inset 0 0 0 1px ${c}55`, whiteSpace: 'pre', opacity: clamp(p * 4) }}>
      {text.slice(0, n)}<span style={{ opacity: n < text.length ? 1 : 0 }}>▍</span>
    </div>
  );
};
export const Big: React.FC<{ text: string; p: number; size?: number; c?: string; grad?: string; sub?: string; ul?: string; w?: number; role?: Role; tilt?: number }> = ({ text, p, size = 72, c = K.ink, grad, sub, ul, w = 420, role = 'title', tilt = -3 }) => (
  <div style={{ transform: `rotate(${tilt}deg)`, transformOrigin: 'left center' }}>
    {sub && <div style={{ marginBottom: 4, marginLeft: size * 0.06 }}><MaskText text={sub} p={p * 1.3} size={size * 0.36} color={K.sub} /></div>}
    <MaskText text={text} p={p} size={size} role={role} color={c} grad={grad} big />
    {ul && <Underline p={p * 1.3 - 0.3} w={w} c={ul} />}
  </div>
);
// 论点编号签
export const PointTag: React.FC<{ n: number; title: string; p: number }> = ({ n, title, p }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 16, opacity: clamp(p * 2), transform: `translateX(${(1 - p) * -40}px)` }}>
    <div style={{ fontFamily: FONT('title'), fontSize: 64, color: K.acc, lineHeight: 1, transform: 'rotate(-6deg)', textShadow: '0 4px 20px rgba(0,0,0,0.6)' }}>0{n}</div>
    <MaskText text={title} p={p} size={38} role="title" />
  </div>
);
// 进场：镜头从远处飞进来（前 10 帧模糊 + 推近）
export const Enter: React.FC<{ children: React.ReactNode; d?: number }> = ({ children, d = 10 }) => {
  const f = useCurrentFrame();
  const p = ease(f / d);
  return <AbsoluteFill style={{ transform: `scale(${lerp(1.14, 1, p)})`, filter: p < 1 ? `blur(${(1 - p) * 16}px)` : undefined }}>{children}</AbsoluteFill>;
};

export { clamp, ease, lerp, usePop, F, K, MONO };
