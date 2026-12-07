// 通用道具因果组件（每期复制到工程 src/，和 Type.tsx 放一起）
// 规矩 4：元素之间要有因果——不是先后出场，而是一个动作导致另一个结果。每个组件都是"道具 + 被作用"。
// 时间约定：t = 组件出现后的秒数（<0 不显示），T = 全局秒数（漂浮用）；各组件的 xxxAt 是"动作发生在第几秒"，卡在嘴里说出那个词的时刻。
//   CutBadge     工牌挂在绳上 → 剪刀过来 → 咔嚓剪断 → 工牌掉出画面        （"绝对不是会用 AI 的人"）
//   TodoClear    工牌上待办 ×N → 进度条跑满、数字一路减 → 盖上"✓ 清空"     （"AI 帮你干完了"）
//   Toggle       开关 + 标签，到点拨过去，颜色和文字一起变                  （"少用 AI：ON → OFF"）
//   FlipCards    一排扣着的问号牌 → 光扫过 → 其中一张翻开，其余变暗          （"路由到哪个模型"）
//   HireRow      "+ 招人"按钮按下 → 新成员从按钮里飞出来落进队列，人数 +1   （"再建一个 Bot"）
//   QuestionSwarm 一堆问题气泡围着中心一个个冒出来，越来越密                 （"全民都关心的问题"）
// 音效建议：剪断 snip、落下 whoosh、点击 click、清空 success、翻牌 flip、按钮 pop。
import React from 'react';
import { FONT, outCubic, outBack } from './Type';

export const PC = { ink: '#E6E9EE', sub: '#81858D', card: '#16181C', light: '#E8ECF1', dark: '#0A0B0E', ice: '#8FA9CC', gold: '#E8B34A', green: '#5FB257', red: '#E5484D', claude: '#D97757' };
const SHADOW = '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)';
const DROP = '0 24px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06)';
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const appearY = (t: number, d = 40) => (1 - outBack(t / 0.45, 1.2)) * d;

// ── 工牌本体（挂绳 + 卡片），CutBadge / TodoClear 共用 ──
export const BadgeCard: React.FC<{ title: string; sub?: string; color?: string; w?: number; children?: React.ReactNode }> = ({ title, sub, color = PC.ice, w = 240, children }) => (
  <div style={{ width: w, borderRadius: 18, background: color, color: PC.dark, padding: '18px 20px 20px', boxShadow: DROP, position: 'relative', fontFamily: FONT('title') }}>
    <div style={{ width: 48, height: 10, borderRadius: 5, background: 'rgba(0,0,0,0.25)', margin: '0 auto 14px' }} />
    <div style={{ fontFamily: FONT('code'), fontSize: 14, opacity: 0.6, letterSpacing: 2 }}>WORKER ID</div>
    <div style={{ fontSize: w * 0.2, lineHeight: 1.05, marginTop: 6 }}>{title}</div>
    {sub ? <div style={{ fontFamily: FONT('info'), fontWeight: 700, fontSize: 18, marginTop: 10, opacity: 0.75 }}>{sub}</div> : null}
    {children}
  </div>
);

// 剪刀（SVG）：open 0–1 = 张开程度
const Scissors: React.FC<{ open: number; size?: number }> = ({ open, size = 150 }) => {
  const a = 22 * open;
  const blade = (sign: number) => (
    <g transform={`rotate(${sign * a} 60 50)`}>
      <path d={`M 60 50 L 150 ${50 - sign * 6} L 150 ${50 + sign * 2} Z`} fill="#DCE1E8" stroke="#9AA3AE" strokeWidth={1.5} />
      <circle cx={30} cy={50 + sign * 18} r={16} fill="none" stroke={PC.claude} strokeWidth={8} />
      <path d={`M 60 50 L 40 ${50 + sign * 10}`} stroke={PC.claude} strokeWidth={8} strokeLinecap="round" />
    </g>
  );
  return (
    <svg width={size} height={size * 0.66} viewBox="0 0 160 100" style={{ overflow: 'visible', filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.5))' }}>
      {blade(1)}{blade(-1)}
      <circle cx={60} cy={50} r={5} fill="#5B636E" />
    </svg>
  );
};

// ── 剪刀剪工牌：绳子从画面顶上垂下 → cutAt 剪断 → 工牌掉出画面 ──
export const CutBadge: React.FC<{ t: number; cutAt?: number; title?: string; sub?: string; color?: string; rope?: number; T?: number }> = ({ t, cutAt = 1.6, title = '会用 AI', sub = '✓ 已认证', color = '#5B7CC9', rope = 300, T = 0 }) => {
  if (t < -0.01) return null;
  const drop = outBack(t / 0.6, 1.1);
  const swing = 6 * Math.exp(-2 * t) * Math.cos(t * 6);
  const cutY = rope * 0.55; // 剪的位置
  // 剪刀：从右边滑到绳子上，张合两次，第二次剪断
  const st = t - (cutAt - 0.9);
  const sx = lerp(260, 10, outCubic(st / 0.6));
  const open = st < 0.6 ? 1 : st < 0.75 ? lerp(1, 0.3, (st - 0.6) / 0.15) : st < 0.9 ? lerp(0.3, 1, (st - 0.75) / 0.15) : cl(1 - (st - 0.9) / 0.08);
  const ct = t - cutAt;
  const fall = ct > 0 ? 0.5 * 2600 * ct * ct : 0; // 自由落体
  const spin = ct > 0 ? 25 * ct + 40 * ct * ct : 0;
  const recoil = ct > 0 ? -cutY * 0.5 * outCubic(ct / 0.35) : 0; // 上半截绳子弹回去
  return (
    <div style={{ position: 'relative', width: 0, height: 0, transform: `rotate(${ct > 0 ? 0 : swing}deg)`, transformOrigin: '0 0' }}>
      {/* 上半截 */}
      <div style={{ position: 'absolute', left: -2, top: -rope, width: 4, height: Math.max(0, (ct > 0 ? cutY + recoil : rope) * drop), background: PC.gold }} />
      {/* 下半截 + 工牌一起掉 */}
      <div style={{ position: 'absolute', left: 0, top: -rope, transform: `translateY(${fall}px) rotate(${spin}deg)`, transformOrigin: `0 ${rope}px`, opacity: cl(1 - (ct - 0.9) / 0.3) }}>
        {ct > 0 ? <div style={{ position: 'absolute', left: -2, top: cutY, width: 4, height: rope - cutY, background: PC.gold }} /> : null}
        <div style={{ position: 'absolute', left: 0, top: rope * drop - 4, transform: 'translateX(-50%)' }}>
          <BadgeCard title={title} sub={sub} color={color} />
        </div>
      </div>
      {st > 0 && ct < 0.5 ? (
        <div style={{ position: 'absolute', left: sx - 52, top: -rope + cutY - 50, opacity: cl(st / 0.2) * cl(1 - (ct - 0.2) / 0.3) }}>
          <Scissors open={open} />
        </div>
      ) : null}
      {/* 剪断瞬间的一道闪光 */}
      {ct > 0 && ct < 0.25 ? <div style={{ position: 'absolute', left: -40, top: -rope + cutY - 3, width: 80, height: 6, borderRadius: 3, background: '#fff', opacity: 1 - ct / 0.25, boxShadow: '0 0 20px #fff' }} /> : null}
    </div>
  );
};

// ── 待办清空：数字随进度递减，跑满后盖章 ──
export const TodoClear: React.FC<{ t: number; from?: number; startAt?: number; dur?: number; title?: string; T?: number }> = ({ t, from = 15, startAt = 1, dur = 1.6, title = '打工牛马', T = 0 }) => {
  if (t < -0.01) return null;
  const p = cl((t - startAt) / dur);
  const left = Math.round(from * (1 - outCubic(p)));
  const done = t > startAt + dur;
  const stamp = outBack((t - startAt - dur) / 0.35, 2);
  return (
    <div style={{ position: 'relative', transform: `translateY(${appearY(t) + Math.sin(T * 1.2) * 3}px) rotate(${Math.sin(T * 0.9) * 1.2}deg)`, opacity: cl(t / 0.2) }}>
      <BadgeCard title={title} color={PC.gold} w={260}>
        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10, fontFamily: FONT('info'), fontWeight: 700, fontSize: 20 }}>
          <span style={{ background: PC.dark, color: done ? PC.green : PC.ink, borderRadius: 999, padding: '4px 14px', fontVariantNumeric: 'tabular-nums' }}>{done ? '✓ 清空' : `待办 ×${left}`}</span>
        </div>
        <div style={{ marginTop: 14, height: 10, borderRadius: 5, background: 'rgba(0,0,0,0.2)', overflow: 'hidden' }}>
          <div style={{ width: `${p * 100}%`, height: '100%', background: PC.dark }} />
        </div>
      </BadgeCard>
      {done ? (
        <div style={{ position: 'absolute', right: -70, top: 150, transform: `rotate(-12deg) scale(${lerp(2.2, 1, cl(stamp))})`, opacity: cl(stamp * 2), border: `5px solid ${PC.green}`, color: PC.green, borderRadius: 12, padding: '4px 16px', fontFamily: FONT('title'), fontSize: 40, background: 'rgba(10,11,14,0.75)' }}>清空</div>
      ) : null}
    </div>
  );
};

// ── 开关：到 flipAt 拨过去 ──
export const Toggle: React.FC<{ t: number; flipAt?: number; label?: string; on?: boolean; onText?: string; offText?: string; onColor?: string; T?: number }> = ({ t, flipAt = 1.2, label = '少用 AI', on = true, onText = 'AI · ON', offText = 'AI · OFF', onColor = PC.gold, T = 0 }) => {
  if (t < -0.01) return null;
  const k = outBack((t - flipAt) / 0.35, 1.4); // 0 → 1
  const state = on ? 1 - cl(k) : cl(k); // 1 = 开
  const knob = on ? 1 - k : k;
  const press = t > flipAt - 0.08 && t < flipAt + 0.1 ? 0.94 : 1;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 26, padding: '22px 30px', borderRadius: 22, background: PC.light, boxShadow: DROP,
      transform: `translateY(${appearY(t) + Math.sin(T * 1.2) * 3}px) scale(${press})`, opacity: cl(t / 0.2) }}>
      <div style={{ fontFamily: FONT('title'), fontSize: 46, color: PC.dark }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 120, height: 64, borderRadius: 32, position: 'relative', boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.2)', backgroundColor: state > 0.5 ? onColor : '#A0A6B0' }}>
          <div style={{ position: 'absolute', top: 6, left: 6 + knob * 56, width: 52, height: 52, borderRadius: 26, background: '#fff', boxShadow: '0 3px 8px rgba(0,0,0,0.3)' }} />
        </div>
        <div style={{ fontFamily: FONT('code'), fontSize: 22, color: '#5B636E', width: 120 }}>{state > 0.5 ? onText : offText}</div>
      </div>
    </div>
  );
};

// ── 翻牌：一排扣着的牌，光扫过，pick 那张在 flipAt 翻开 ──
export type FaceCard = { front: React.ReactNode; color?: string };
export const FlipCards: React.FC<{ t: number; cards: FaceCard[]; pick: number; flipAt?: number; w?: number; h?: number; gap?: number; T?: number }> = ({ t, cards, pick, flipAt = 1.8, w = 170, h = 230, gap = 28, T = 0 }) => {
  if (t < -0.01) return null;
  const scanT = t - 0.5; // 光从左往右扫一遍，停在 pick 上
  const scanPos = lerp(-1, pick, outCubic(cl(scanT / (flipAt - 0.6))));
  const ft = t - flipAt;
  return (
    <div style={{ display: 'flex', gap, perspective: 1200 }}>
      {cards.map((c, i) => {
        const a = outBack((t - i * 0.08) / 0.45, 1.2);
        const isPick = i === pick;
        const rot = isPick ? 180 * outBack(cl(ft / 0.55), 1.1) : 0;
        const lift = isPick ? -30 * outCubic(cl(ft / 0.3)) : 0;
        const dim = !isPick && ft > 0.3 ? 0.35 : 1;
        const lit = Math.max(0, 1 - Math.abs(scanPos - i) * 1.4) * (ft < 0 ? 1 : 0);
        return (
          <div key={i} style={{ width: w, height: h, position: 'relative', transformStyle: 'preserve-3d', opacity: cl(a) * dim,
            transform: `translateY(${(1 - a) * 60 + lift + Math.sin(T * 1.3 + i) * 3}px) rotateY(${rot}deg) scale(${isPick && ft > 0 ? 1.08 : 1})` }}>
            {/* 背面（问号） */}
            <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: 18, background: `linear-gradient(160deg, #2A2F37, #191C21)`, boxShadow: `${DROP}, 0 0 0 ${2 + lit * 2}px rgba(143,169,204,${0.15 + lit * 0.7})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT('title'), fontSize: w * 0.5, color: `rgba(230,233,238,${0.35 + lit * 0.6})` }}>?</div>
            {/* 正面 */}
            <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 18, background: c.color ?? PC.light, boxShadow: `${DROP}, 0 0 40px ${c.color ?? PC.ice}66`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 10 }}>{c.front}</div>
          </div>
        );
      })}
    </div>
  );
};

// ── 招人：按钮在 hires 的每个时间点被按一下，新成员飞进队列 ──
export type Member = { name: string; color: string; at: number };
export const HireRow: React.FC<{ t: number; members: Member[]; label?: string; T?: number }> = ({ t, members, label = '在岗', T = 0 }) => {
  if (t < -0.01) return null;
  const count = members.filter((m) => t >= m.at + 0.45).length;
  const lastPress = members.map((m) => m.at).filter((a) => a > 0 && t >= a - 0.12).pop();
  const pressK = lastPress !== undefined ? t - lastPress : 9;
  const press = pressK > -0.12 && pressK < 0.12 ? 0.9 : 1;
  const slot = 150;
  const btnX = members.length * slot + 40;
  return (
    <div style={{ position: 'relative', height: 220, width: btnX + 220, opacity: cl(t / 0.2), transform: `translateY(${appearY(t) + Math.sin(T * 1.1) * 3}px)` }}>
      <div style={{ position: 'absolute', left: 0, top: 0, fontFamily: FONT('info'), fontWeight: 700, fontSize: 26, color: PC.sub }}>
        {label} <span style={{ fontFamily: FONT('title'), fontSize: 56, color: PC.ink, fontVariantNumeric: 'tabular-nums' }}>{count}</span> 位
      </div>
      {members.map((m, i) => {
        const mt = t - m.at;
        if (mt < 0) return null;
        // 从按钮位置飞到自己的格子，落地弹一下
        const fp = m.at <= 0 ? 1 : outCubic(cl(mt / 0.45));
        const x = lerp(btnX + 60, i * slot, fp);
        const y = 90 - Math.sin(fp * Math.PI) * 90 * (m.at <= 0 ? 0 : 1);
        const land = m.at <= 0 ? outBack(mt / 0.4) : 1 + 0.08 * Math.sin(cl((mt - 0.45) / 0.3) * Math.PI);
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, width: 120, textAlign: 'center', transform: `scale(${land})` }}>
            <div style={{ width: 84, height: 84, margin: '0 auto', borderRadius: 24, background: m.color, boxShadow: `0 12px 30px ${m.color}55` }} />
            <div style={{ marginTop: 10, fontFamily: FONT('info'), fontWeight: 700, fontSize: 22, color: PC.ink, textShadow: SHADOW }}>{m.name}</div>
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: btnX, top: 100, padding: '16px 30px', borderRadius: 999, background: PC.gold, color: PC.dark, fontFamily: FONT('title'), fontSize: 34,
        boxShadow: '0 12px 30px rgba(232,179,74,0.35)', transform: `scale(${press})` }}>+ 招人</div>
    </div>
  );
};

// ── 问题气泡：围着中心 (cx, cy) 一个个冒出来；qs = [文字, 出现秒, 是否高亮] ──
export const QuestionSwarm: React.FC<{ t: number; qs: [string, number, boolean?][]; cx: number; cy: number; rx?: number; ry?: number; avoid?: number; T?: number; out?: number }> = ({ t, qs, cx, cy, rx = 640, ry = 360, avoid = 260, T = 0, out }) => {
  if (t < -0.01) return null;
  const leave = out !== undefined ? outCubic((t - out) / 0.5) : 0;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 1 - leave }}>
      {qs.map(([q, at, hi], i) => {
        const p = outBack((t - at) / 0.4, 1.6);
        if (t < at) return null;
        // 黄金角均匀撒点，避开中心（人脸）
        const ang = i * 2.39996 + 0.6;
        const rr = 0.55 + 0.45 * ((i * 0.618) % 1);
        let x = cx + Math.cos(ang) * rx * rr, y = cy + Math.sin(ang) * ry * rr;
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
        if (d < avoid) { x = cx + (dx / d) * avoid; y = cy + (dy / d) * avoid; }
        const drift = Math.sin(T * 0.8 + i) * 6;
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y + drift, transform: `translate(-50%,-50%) scale(${p})`, opacity: cl((t - at) / 0.15) * (hi ? 1 : 0.85),
            padding: '10px 20px', borderRadius: 999, whiteSpace: 'nowrap', background: hi ? PC.gold : 'rgba(22,24,28,0.88)', color: hi ? PC.dark : PC.ink,
            border: hi ? 'none' : '1px solid rgba(255,255,255,0.1)', fontFamily: FONT('info'), fontWeight: 700, fontSize: hi ? 30 : 24, boxShadow: '0 10px 30px rgba(0,0,0,0.45)' }}>{q}</div>
        );
      })}
    </div>
  );
};
