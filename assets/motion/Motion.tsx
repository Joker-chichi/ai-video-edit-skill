// 动效基础件：实测缓动、进出场、错峰、颗粒、暗角、事件光、扫光、点击压扁、截图推近上限
// 参数来源：motionmaxxing 对 53 段专业动效的逐帧测量（30fps 中位数），按"别急"的节奏取偏慢一档。
import React from 'react';
import { AbsoluteFill, Easing, staticFile, useCurrentFrame } from 'remotion';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ── 缓动：每个角色用自己的曲线，不要全片一条 ──────────────────────
export const EZ = {
  snapSettle: Easing.bezier(0.05, 0.9, 0.2, 1), // 主角进场：前 4 帧走完约 60%，再拖长尾巴
  softLand: Easing.bezier(0.2, 0.7, 0.3, 1), // 普通落地（默认）
  glide: Easing.bezier(0.25, 0.8, 0.35, 1), // 轻一点的落地
  accelExit: Easing.bezier(0.55, 0, 0.9, 0.45), // 离场：越走越快，最后一帧最快
  gentleIn: Easing.bezier(0.4, 0, 0.8, 0.4), // 缓加速（收缩、淡出）
  inOut: Easing.bezier(0.45, 0, 0.55, 1), // 镜头推拉
  cruise: Easing.linear, // 只给背景慢漂移
};

// 晚、小、慢的"探过头再回来"：峰值 1.08 出现在 72% 处。全片少用，给落位那一下。
export const popOver = (t: number) => {
  t = clamp(t);
  if (t < 0.72) return 1.08 * EZ.softLand(t / 0.72);
  return 1.08 - 0.08 * EZ.inOut((t - 0.72) / 0.28);
};

// 默认时长（帧，30fps）
export const DUR = { move: 12, hero: 16, fade: 5, blur: 7, exit: 10, exitFade: 5 };

export type Pose = { x?: number; y?: number; scale?: number; blur?: number; rot?: number };

// 0→1 进度（带缓动）
export const prog = (f: number, start: number, dur: number, ez: (t: number) => number = EZ.softLand) =>
  ez(clamp((f - start) / dur));

const poseStyle = (p: Required<Pose>, opacity: number): React.CSSProperties => ({
  transform: `translate(${p.x}px, ${p.y}px) scale(${p.scale}) rotate(${p.rot}deg)`,
  filter: p.blur > 0.05 ? `blur(${p.blur}px)` : undefined,
  opacity,
});

const fill = (p: Pose): Required<Pose> => ({ x: p.x ?? 0, y: p.y ?? 0, scale: p.scale ?? 1, blur: p.blur ?? 0, rot: p.rot ?? 0 });

/**
 * 进场 + 出场一条龙。元素靠"运动"进场，透明度只是 5 帧的辅助。
 * from：进场前的姿态（例如 {y: 40, blur: 6}）；to：离场去向（例如 {x: -300}），不给就不离场。
 */
export const motionStyle = (
  f: number,
  o: { at: number; from?: Pose; dur?: number; ez?: (t: number) => number; outAt?: number; to?: Pose; outDur?: number; hero?: boolean },
): React.CSSProperties => {
  const dur = o.dur ?? (o.hero ? DUR.hero : DUR.move);
  const ez = o.ez ?? (o.hero ? EZ.snapSettle : EZ.softLand);
  const a = fill(o.from ?? { y: 36, blur: 5 });
  const t = prog(f, o.at, dur, ez);
  let p: Required<Pose> = {
    x: lerp(a.x, 0, t), y: lerp(a.y, 0, t), scale: lerp(a.scale, 1, t), rot: lerp(a.rot, 0, t),
    blur: lerp(a.blur, 0, prog(f, o.at, DUR.blur)),
  };
  let op = clamp((f - o.at) / DUR.fade, 0, 1);
  if (o.outAt !== undefined && f >= o.outAt) {
    const b = fill(o.to ?? { y: -24, scale: 0.96 });
    const od = o.outDur ?? DUR.exit;
    const u = prog(f, o.outAt, od, EZ.accelExit);
    p = { x: lerp(0, b.x, u), y: lerp(0, b.y, u), scale: lerp(1, b.scale, u), rot: lerp(0, b.rot, u), blur: lerp(0, b.blur, u) };
    op = 1 - clamp((f - (o.outAt + od - DUR.exitFade)) / DUR.exitFade);
  }
  if (f < o.at) op = 0;
  return poseStyle(p, op);
};

/** 错峰：间隔 1–3 帧、不均匀，整组尽量 0.6 秒内到齐。i 从 0 开始。 */
export const staggerAt = (i: number, start: number, gaps: number[] = [3, 2, 2, 3, 2, 2, 3]) => {
  let t = start;
  for (let k = 0; k < i; k++) t += gaps[k % gaps.length];
  return t;
};
/** 批量进场越来越快（发牌感）：首个间隔 g0，逐个乘 r，最小 1 帧。满了以后停 0.5 秒再切。 */
export const accelStaggerAt = (i: number, start: number, g0 = 6, r = 0.78) => {
  let t = start, g = g0;
  for (let k = 0; k < i; k++) { t += Math.max(1, Math.round(g)); g *= r; }
  return t;
};

/** 停住时保留一样活的东西：0.5–1% 的慢缩放 + 1–2px/帧以内的漂移。 */
export const alive = (f: number, since: number, o: { creep?: number; driftX?: number } = {}) => {
  const k = Math.max(0, f - since);
  return `translateX(${(o.driftX ?? 0.4) * k}px) scale(${1 + (o.creep ?? 0.00012) * k})`;
};

// ── 点击：光标最低点那一帧，被点的东西同时被压扁，再慢慢弹回（不回弹过头）──
export const hitScale = (f: number, at: number, depth = 0.82) => {
  if (f < at) return 1;
  const k = f - at;
  if (k <= 2) return lerp(1, depth, EZ.glide(k / 2));
  if (k <= 4) return depth; // 最低点停 2 帧
  return lerp(depth, 1, EZ.softLand(clamp((k - 4) / 8)));
};

// ── 事件光：只在事件发生时亮，3 帧到峰值，约 0.3 秒衰减 ──
export const glowAt = (f: number, at: number) => {
  if (f < at) return 0;
  const k = f - at;
  return k < 3 ? k / 3 : Math.exp(-(k - 3) / 6);
};
export const glowShadow = (g: number, rgb = '143,169,204') =>
  g > 0.01 ? `0 0 ${Math.round(35 * g)}px rgba(${rgb},${(0.4 * g).toFixed(3)})` : 'none';

/** 扫光：一条光带斜着扫过一个元素，裁在它的圆角里。一个镜头最多给主角一次。 */
export const Sweep: React.FC<{ at: number; dur?: number; radius?: number; strength?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, dur = 14, radius = 24, strength = 0.22, children, style }) => {
  const f = useCurrentFrame();
  const t = clamp((f - at) / dur);
  const on = f >= at && t < 1;
  return (
    <div style={{ position: 'relative', borderRadius: radius, overflow: 'hidden', ...style }}>
      {children}
      {on && (
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: `linear-gradient(105deg, transparent 0%, transparent ${lerp(-40, 100, EZ.inOut(t))}%, rgba(255,255,255,${strength}) ${lerp(-30, 110, EZ.inOut(t))}%, transparent ${lerp(-20, 120, EZ.inOut(t))}%)`,
          mixBlendMode: 'screen',
        }} />
      )}
    </div>
  );
};

// ── 画面质感：颗粒 + 暗角，放在合成最上层（字幕之下）──
/** 胶片颗粒：8 张零均值噪点图轮换（白点/黑点各半，不抬黑位），每 2 帧换一张、随机偏移。能抖散暗底渐变的色带。
 *  贴图在 assets/motion/grain/ → 复制到 public/grain/。颗粒会抬高码率，出片码率要够（抖音二压后仍保留质感）。 */
export const Grain: React.FC<{ opacity?: number; every?: number }> = ({ opacity = 0.35, every = 2 }) => {
  const f = useCurrentFrame();
  const i = Math.floor(f / every);
  const n = i % 8;
  const ox = (i * 137) % 256, oy = (i * 59) % 256;
  return (
    <AbsoluteFill style={{
      pointerEvents: 'none', opacity,
      backgroundImage: `url(${staticFile(`grain/g${n}.png`)})`,
      backgroundRepeat: 'repeat', backgroundPosition: `${ox}px ${oy}px`,
    }} />
  );
};
/** 暗角：很轻，边缘压暗约 30%，不要做成一圈黑。 */
export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.32 }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(ellipse 75% 70% at 50% 45%, transparent 55%, rgba(0,0,0,${strength}) 100%)` }} />
);

// ── 截图清晰度 ──
// 实测：Remotion 渲染时 Chromium 会按最终大小重新栅格化 3D 层，
// 网页文字推近 2.57 倍依然清楚，CSS zoom 之类的技巧没有区别。真正的上限是截图源图分辨率：
// 源图宽度 ≥ 显示宽度 × 最大推近倍数，否则必糊。用 maxPush 先算一下能推多近。
export const maxPush = (srcW: number, displayW: number) => +(srcW / displayW).toFixed(2);

// ── 运动拖影（smear）：沿运动方向的单向模糊 ──
/**
 * 实测：@remotion/motion-blur 的 CameraMotionBlur 把 N 张采样各压到 1/N 再叠加，暗底上 8 位量化严重，
 * 卡片从 (27,29,35) 跳成 (35,35,35)，开关那一帧会闪，**不用**。
 * 改用 SVG feGaussianBlur 按速度做单向模糊：一次滤镜、不偏色、几乎不增加渲染时间。
 * vx / vy = 这一帧的位移（px/帧），用 velocity() 从位置函数算。速度低于 6px/帧时不加。
 */
export const velocity = (pos: (g: number) => number, f: number) => pos(f + 0.5) - pos(f - 0.5);
let smearSeq = 0;
export const Smear: React.FC<{ vx?: number; vy?: number; k?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ vx = 0, vy = 0, k = 0.35, children, style }) => {
  const id = React.useMemo(() => `smear${++smearSeq}`, []);
  const sx = Math.abs(vx) > 6 ? Math.min(60, Math.abs(vx) * k) : 0;
  const sy = Math.abs(vy) > 6 ? Math.min(60, Math.abs(vy) * k) : 0;
  if (!sx && !sy) return <div style={style}>{children}</div>;
  return (
    <div style={{ ...style, filter: `url(#${id})` }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id={id} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation={`${sx} ${sy}`} />
        </filter>
      </svg>
      {children}
    </div>
  );
};
