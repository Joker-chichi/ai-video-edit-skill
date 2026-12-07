// 通用人物站位组件（每期复制到工程 src/，和 Type.tsx 放一起）
// 思路：同一条口播素材从头到尾只挂一个视频，靠"窗口位置 + 缩放 + 裁切"在几种站位之间连续变形，不切镜头。
//   PersonStage  按 shots 时间表摆放人物，换站位时平滑变形（约 0.8 秒）
//   usePersonLayout / toScreen  算出当前站位，把"画面里的某个点"（比如衣柜把手）换算成屏幕坐标，元素就能挂在房间里跟着人走
//   Hang         挂绳吊牌：从窗口顶边垂下来，落下后摆几下停住
//   Emphasis     强调时刻：人不放大，只压暗四周 + 上下黑边 + 胸前逐字大字
// 规矩：人物只缩小不放大（s ≤ 1）；小窗只放左下（抖音右侧有点赞栏）；一段一个站位，同一站位不连用两段。
import React from 'react';
import { OffthreadVideo, staticFile } from 'remotion';
import { FONT, outCubic, outBack } from './Type';

const W = 1920, H = 1080;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (x: number) => { const t = cl(x); return t * t * t * (t * (t * 6 - 15) + 10); }; // 起止都柔
const SHADOW = '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)';

// 每期改这里：人脸在原片里的位置（0–1），抽一帧量一下
export const PERSON_CONFIG = { faceX: 0.6, faceY: 0.33, tone: 'saturate(0.86) brightness(0.95)', ring: 'rgba(143,169,204,0.55)' };

// 一个站位 = 屏幕上的窗口 + 视频缩放 + 人脸落在窗口里的哪个位置
export type Shot = {
  x: number; y: number; w: number; h: number; // 窗口（屏幕像素）
  s: number;           // 视频缩放，≤ 1（只缩小不放大）
  fx: number; fy: number; // 人脸落在窗口里的相对位置
  r: number;           // 圆角
  fl: number; fr: number; // 左 / 右边羽化宽度（像素），0 = 硬边
  ring: number;        // 描边 + 阴影强度 0–1（小窗用）
};
export const SHOTS = {
  full: { x: 0, y: 0, w: W, h: H, s: 1, fx: 0.5, fy: 0.4, r: 0, fl: 0, fr: 0, ring: 0 },
  sideR: { x: 760, y: 0, w: 1160, h: H, s: 1, fx: 0.5, fy: 0.4, r: 0, fl: 260, fr: 0, ring: 0 },   // 人在右，左边留给内容
  sideL: { x: 0, y: 0, w: 1160, h: H, s: 1, fx: 0.5, fy: 0.4, r: 0, fl: 0, fr: 260, ring: 0 },     // 人在左，右边留给内容
  window: { x: 90, y: 200, w: 600, h: 640, s: 0.62, fx: 0.5, fy: 0.4, r: 26, fl: 0, fr: 0, ring: 1 }, // 左侧窗口，右边放大内容
  corner: { x: 56, y: 690, w: 290, h: 290, s: 0.34, fx: 0.5, fy: 0.45, r: 145, fl: 0, fr: 0, ring: 1 }, // 左下圆头像，全屏内容时用
} satisfies Record<string, Shot>;
export type ShotName = keyof typeof SHOTS;

// 时间表：[[第几秒, 站位], ...]，第一项一般是 0；站位可以是名字也可以是自定义 Shot
export type ShotCue = [number, ShotName | Shot];
const resolve = (s: ShotName | Shot): Shot => (typeof s === 'string' ? SHOTS[s] : s);
const mix = (a: Shot, b: Shot, p: number): Shot => {
  const o = {} as Shot;
  (Object.keys(a) as (keyof Shot)[]).forEach((k) => { o[k] = lerp(a[k], b[k], p); });
  return o;
};

export type Layout = Shot & { vx: number; vy: number; vw: number; vh: number; morph: number };
// 算当前站位：换站位时用 dur 秒平滑过去
export const usePersonLayout = (shots: ShotCue[], T: number, dur = 0.8): Layout => {
  let i = 0;
  while (i + 1 < shots.length && T >= shots[i + 1]![0]) i++;
  const cur = resolve(shots[i]![1]);
  const prev = i > 0 ? resolve(shots[i - 1]![1]) : cur;
  const p = smooth((T - shots[i]![0]) / dur);
  const sh = mix(prev, cur, p);
  const s = Math.min(1, sh.s);
  const vw = W * s, vh = H * s;
  const { faceX, faceY } = PERSON_CONFIG;
  // 人脸对准窗口里的 (fx, fy)，但视频不能露出窗口外的空白
  const vx = cl(sh.x + sh.fx * sh.w - faceX * vw, sh.x + sh.w - vw, sh.x);
  const vy = cl(sh.y + sh.fy * sh.h - faceY * vh, sh.y + sh.h - vh, sh.y);
  return { ...sh, s, vx, vy, vw, vh, morph: p < 1 && i > 0 ? 1 : 0 };
};
// 画面里的点（原片 0–1 坐标）→ 屏幕坐标；visible = 这个点当前在窗口里
export const toScreen = (L: Layout, u: number, v: number) => {
  const x = L.vx + u * L.vw, y = L.vy + v * L.vh;
  return { x, y, visible: x >= L.x && x <= L.x + L.w && y >= L.y && y <= L.y + L.h };
};

// 人物本体
export const PersonStage: React.FC<{
  shots: ShotCue[]; T: number; dur?: number; src?: string; startFrom?: number;
  renderVideo?: (style: React.CSSProperties) => React.ReactNode; // 接剪辑表时传进来（比如 core.tsx 的 AV）
}> = ({ shots, T, dur = 0.8, src = 'a.mp4', startFrom = 0, renderVideo }) => {
  const L = usePersonLayout(shots, T, dur);
  const mask = L.fl > 1 || L.fr > 1 ? `linear-gradient(90deg, transparent 0, #000 ${L.fl}px, #000 calc(100% - ${L.fr}px), transparent 100%)` : undefined;
  const vStyle: React.CSSProperties = { position: 'absolute', left: L.vx - L.x, top: L.vy - L.y, width: L.vw, height: L.vh, filter: PERSON_CONFIG.tone, maxWidth: 'none' };
  return (
    <div style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h, borderRadius: L.r, overflow: 'hidden', background: '#000',
      WebkitMaskImage: mask, maskImage: mask,
      boxShadow: L.ring > 0.01 ? `0 0 0 ${2 * L.ring}px ${PERSON_CONFIG.ring}, 0 ${30 * L.ring}px ${80 * L.ring}px rgba(0,0,0,${0.55 * L.ring})` : 'none' }}>
      {renderVideo ? renderVideo(vStyle) : <OffthreadVideo src={staticFile(src)} startFrom={startFrom} muted style={vStyle} />}
    </div>
  );
};

// 抠像层：只有人（assets/matte/matte.py 抠出来的透明 WebM），和 PersonStage 用同一套站位，叠在最上面。
// 图层顺序：PersonStage（原片，含房间）→ BgDim（压暗房间）→ 身后的元素（大字、卡片墙）→ PersonCutout（人）→ 身前的元素
// 注意：抠像视频要和原片同起点、同时长（用 matte.py 的 --start/--dur 对齐剪辑表的片段）。
export const PersonCutout: React.FC<{
  shots: ShotCue[]; T: number; dur?: number; src: string; startFrom?: number;
  renderVideo?: (style: React.CSSProperties) => React.ReactNode;
}> = ({ shots, T, dur = 0.8, src, startFrom = 0, renderVideo }) => {
  const L = usePersonLayout(shots, T, dur);
  const mask = L.fl > 1 || L.fr > 1 ? `linear-gradient(90deg, transparent 0, #000 ${L.fl}px, #000 calc(100% - ${L.fr}px), transparent 100%)` : undefined;
  const vStyle: React.CSSProperties = { position: 'absolute', left: L.vx - L.x, top: L.vy - L.y, width: L.vw, height: L.vh, filter: PERSON_CONFIG.tone, maxWidth: 'none' };
  return (
    <div style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h, borderRadius: L.r, overflow: 'hidden', WebkitMaskImage: mask, maskImage: mask, pointerEvents: 'none' }}>
      {renderVideo ? renderVideo(vStyle) : <OffthreadVideo src={staticFile(src)} startFrom={startFrom} muted transparent style={vStyle} />}
    </div>
  );
};

// 压暗房间（放在 PersonStage 和 PersonCutout 之间）：人不受影响，只有背景变暗、变虚
export const BgDim: React.FC<{ L: Layout; k: number; color?: string }> = ({ L, k, color = '10,11,14' }) => (
  k <= 0.001 ? null : <div style={{ position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h, borderRadius: L.r, background: `rgba(${color},${0.72 * k})`, backdropFilter: `blur(${6 * k}px)` }} />
);

// 字压在人身后：巨型字，放在 BgDim 和 PersonCutout 之间；words 依次砸下来
export const BehindText: React.FC<{ t: number; words: [string, number, number, number][]; size?: number; color?: string; out?: number }> = ({ t, words, size = 300, color = '#E8B34A', out }) => {
  if (t < -0.01) return null;
  const leave = out !== undefined ? outCubic((t - out) / 0.35) : 0;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 1 - leave }}>
      {words.map(([w, at, x, y], i) => {
        const p = (t - at) / 0.4;
        if (p < 0) return null;
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, fontFamily: FONT('title'), fontSize: size, lineHeight: 1, color, whiteSpace: 'nowrap',
            transform: `translateY(${(1 - outBack(p, 1.3)) * -120}px) scale(${1 + leave * 0.1})`, opacity: cl(p * 3), textShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>{w}</div>
        );
      })}
    </div>
  );
};

// 挂绳吊牌：挂在画面里的某个点（u, v），绳子从窗口顶边垂下来；t = 出现后的秒数
export const Hang: React.FC<{ L: Layout; u: number; v: number; t: number; children: React.ReactNode; color?: string; out?: number; tagW?: number }> = ({ L, u, v, t, children, color = '#8FA9CC', out, tagW = 260 }) => {
  if (t < -0.01) return null;
  const { x, y, visible } = toScreen(L, u, v);
  const leave = out !== undefined ? outCubic((t - out) / 0.4) : 0;
  const k = L.s; // 人物缩小时吊牌一起缩
  const drop = outBack(t / 0.55, 1.1);
  const swing = 14 * Math.exp(-2.6 * t) * Math.cos(t * 7.5) * cl(t / 0.3); // 落下后摆几下停住
  const ropeTop = L.y;
  const ropeLen = Math.max(0, (y - ropeTop) * drop);
  const fade = (visible ? 1 : 0.0) * (1 - leave) * cl(t / 0.1);
  // 吊牌靠近画面边缘时往里挪，绳子不动
  const half = (tagW * k) / 2;
  const shift = Math.min(0, W - 40 - (x + half)) + Math.max(0, 40 - (x - half));
  return (
    <div style={{ position: 'absolute', left: x, top: ropeTop, width: 0, height: 0, opacity: fade, transformOrigin: '0 0', transform: `rotate(${swing}deg)` }}>
      <div style={{ position: 'absolute', left: -1.5 * k, top: 0, width: 3 * k, height: ropeLen, background: color, opacity: 0.85 }} />
      <div style={{ position: 'absolute', left: 0, top: ropeLen, transform: `translate(calc(-50% + ${shift}px), 0) scale(${k})`, transformOrigin: '50% 0' }}>
        <div style={{ width: 14, height: 14, borderRadius: 7, background: color, margin: '0 auto -7px', position: 'relative', zIndex: 1 }} />
        {children}
      </div>
    </div>
  );
};

// 强调：t = 出现后的秒数；words 逐个蹦出（[文字, 出现秒, 是否高亮]）；until = 第几秒开始退场
export const Emphasis: React.FC<{ L: Layout; t: number; until: number; words: [string, number, boolean?][]; mark?: string; size?: number }> = ({ L, t, until, words, mark = '#E8B34A', size = 92 }) => {
  if (t < -0.01 || t > until + 0.5) return null;
  const inP = outCubic(t / 0.45);
  const outP = outCubic((t - until) / 0.4);
  const k = inP * (1 - outP);
  const face = toScreen(L, PERSON_CONFIG.faceX, PERSON_CONFIG.faceY);
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* 四周压暗，人脸附近保持亮 */}
      <div style={{ position: 'absolute', inset: 0, opacity: k, background: `radial-gradient(ellipse 520px 620px at ${face.x}px ${face.y + 120}px, rgba(0,0,0,0) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.78) 100%)` }} />
      {/* 上下黑边 */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 96 * k, background: '#000' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 96 * k, background: '#000' }} />
      {/* 胸前逐字大字：一个词一个词蹦出来，高亮词带荧光笔 */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: face.y + 330, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0 6px', opacity: 1 - outP }}>
        {words.map(([w, at, hi], i) => {
          const p = (t - at) / 0.32;
          if (p < 0) return null;
          return (
            <span key={i} style={{ position: 'relative', display: 'inline-block', fontFamily: FONT(hi ? 'title' : 'info'), fontWeight: 700, fontSize: hi ? size * 1.15 : size, color: '#fff', textShadow: SHADOW,
              transform: `translateY(${(1 - outBack(p)) * 40}px) rotate(${hi ? -3 : 0}deg)`, opacity: cl(p * 3) }}>
              {hi ? <span style={{ position: 'absolute', left: -8, right: -8, bottom: size * 0.08, height: size * 0.45, background: mark, opacity: 0.85, borderRadius: 8,
                transform: `scaleX(${outCubic((t - at - 0.15) / 0.35)}) skewX(-8deg)`, transformOrigin: 'left center', zIndex: -1 }} /> : null}
              <span style={{ position: 'relative' }}>{w}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
};
