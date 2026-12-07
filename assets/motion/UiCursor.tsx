// 演示用光标：大号进场缩回、沿弧线走、到点先停再按、按下压缩、加速离场
// 规矩（motionmaxxing ui-demo）：全片一种光标；放最上层、在镜头组外面；同一时间只有一个；不用水波纹圈。
// 被点的东西用 Motion.tsx 的 hitScale(f, clickFrame) 在同一帧压扁；反馈出现在界面上，不在光标上。
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { EZ } from './Motion';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Waypoint = { f: number; x: number; y: number }; // f = 到达这个点的帧（尖端坐标）

type Props = {
  path: Waypoint[]; // 至少 1 个点；第一个点是进场落点
  clicks?: number[]; // 按下的帧（应在到点后 2–5 帧；镜头要推近就先推完再按）
  exitAt?: number; // 从最后一个点加速离场的帧
  size?: number; // 静止时的高度，约 0.04–0.06 画宽
  arc?: number; // 弧度系数，0 = 走直线
};

const ENTER = 14;

// 位置 + 当前移动速度（用于倾斜）
const where = (f: number, path: Waypoint[], arc: number) => {
  const at = (g: number) => {
    if (g <= path[0].f) return { x: path[0].x, y: path[0].y };
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      if (g > b.f) continue;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const travel = clamp(dist / 45, 10, 22);
      const depart = Math.max(a.f + 2, b.f - travel);
      const t = EZ.softLand(clamp((g - depart) / (b.f - depart)));
      const nx = -(b.y - a.y) / (dist || 1), ny = (b.x - a.x) / (dist || 1); // 法线
      const bow = dist * arc * Math.sin(Math.PI * t);
      return { x: lerp(a.x, b.x, t) + nx * bow, y: lerp(a.y, b.y, t) + ny * bow };
    }
    const last = path[path.length - 1];
    return { x: last.x, y: last.y };
  };
  const p = at(f), q = at(f + 1);
  return { ...p, vx: q.x - p.x };
};

export const UiCursor: React.FC<Props> = ({ path, clicks = [], exitAt, size = 52, arc = 0.12 }) => {
  const f = useCurrentFrame();
  const enterAt = path[0].f - ENTER;
  if (f < enterAt) return null;
  if (exitAt !== undefined && f > exitAt + 10) return null;

  let { x, y, vx } = where(f, path, arc);
  let scale = 1, blur = 0;

  // 进场：从右下大号带模糊处飞来，第一帧就走完大半，再缩回正常大小
  if (f < path[0].f) {
    const t = EZ.snapSettle(clamp((f - enterAt) / ENTER));
    x = lerp(path[0].x + 260, path[0].x, t);
    y = lerp(path[0].y + 220, path[0].y, t);
    scale = lerp(1.9, 1, t);
    blur = lerp(4, 0, t);
    vx = -8 * (1 - t);
  }
  // 按下：2 帧压到 0.8、尖端下沉，3 帧弹回
  for (const c of clicks) {
    const k = f - c;
    if (k >= 0 && k <= 5) {
      const d = k <= 2 ? EZ.glide(k / 2) : 1 - EZ.softLand((k - 2) / 3);
      scale *= 1 - 0.2 * d;
      y += 4 * d;
    }
  }
  // 离场：加速冲出画面右下
  if (exitAt !== undefined && f >= exitAt) {
    const u = EZ.accelExit(clamp((f - exitAt) / 10));
    x += 520 * u; y += 360 * u; blur = 3 * u; vx = 30 * u;
  }
  const lean = clamp(vx * 0.6, -20, 20);
  const s = size / 34;

  return (
    <svg
      width={30 * s} height={38 * s} viewBox="-3 -3 30 38"
      style={{
        position: 'absolute', left: x - 3 * s, top: y - 3 * s, overflow: 'visible',
        transform: `rotate(${lean}deg) scale(${scale})`, transformOrigin: `${3 * s}px ${3 * s}px`,
        filter: `drop-shadow(0 8px 16px rgba(0,0,0,0.55))${blur > 0.1 ? ` blur(${blur}px)` : ''}`,
      }}
    >
      <path d="M0 0 L0 29 L7.5 22.5 L12.5 33.5 L17.5 31.3 L12.6 20.6 L22.5 20.6 Z"
        fill="#F4F6F9" stroke="#0A0B0E" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  );
};
