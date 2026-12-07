// 通用证据组件（每期复制到工程 src/，和 Type.tsx 放一起）
// 来由：一页枝鸥引用推文 / 报告时，原文截图 + 荧光笔划重点句 + 旁边浮出中文；趋势类选题用日期时间轴串证据，最后收拢成一句结论。
//   SourceShot  原文截图：入场 → 镜头推近到要划的那句 → 荧光笔从左往右刷过 → 旁边浮出译文 / 点评（浮字 + 引线，不装框）
//   Timeline    时间轴证据链：轴线画出来 → 播放头走到每个日期，事件卡弹出 → 可以"倒带"回早一点的日期插入一条 → 最后所有卡收拢成结论
// 截图里的用户名、头像、链接要先打码再放进来。
// 时间约定：t = 组件出现后的秒数（<0 不显示），T = 全局秒数（漂浮用）；各 at 卡在嘴里说出那句话的时刻。
import React from 'react';
import { Img, staticFile } from 'remotion';
import { FONT, outCubic, outBack, Reveal, Emph } from './Type';

export const EC = { ink: '#E6E9EE', sub: '#81858D', dark: '#0A0B0E', ice: '#8FA9CC', gold: '#E8B34A', green: '#5FB257', red: '#E5484D', claude: '#D97757' };
const SHADOW = '0 4px 24px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)';
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smooth = (x: number) => { const t = cl(x); return t * t * (3 - 2 * t); };

// ── 原文截图 ──
// marks：要划的句子，坐标是截图原始像素 [x, y, w, h]；at = 开始划的秒；note = 旁边浮出的译文 / 点评；side = 浮字放在截图左边还是右边
export type Mark = { box: [number, number, number, number]; at: number; note?: string; color?: string; side?: 'left' | 'right' };
export const SourceShot: React.FC<{
  t: number; src: string; iw: number; ih: number; w: number; marks: Mark[]; source?: string; zoom?: number; T?: number; radius?: number;
}> = ({ t, src, iw, ih, w, marks, source, zoom = 1.35, T = 0, radius = 18 }) => {
  if (t < -0.01) return null;
  const s = w / iw, h = ih * s;
  const appear = outBack(t / 0.55, 1.1);
  // 镜头：推近到"当前正在划"的那句（最后一个已开始的 mark），句子之间平移过去
  let cur = -1;
  marks.forEach((m, i) => { if (t >= m.at - 0.6) cur = i; });
  const focus = (i: number) => { const [x, y, bw, bh] = marks[i]!.box; return [(x + bw / 2) * s, (y + bh / 2) * s]; };
  let fx = w / 2, fy = h / 2, z = 1;
  if (cur >= 0) {
    const p = smooth((t - (marks[cur]!.at - 0.6)) / 0.6);
    const [ax, ay] = cur > 0 ? focus(cur - 1) : [w / 2, h / 2];
    const [bx, by] = focus(cur);
    fx = lerp(ax, bx, p); fy = lerp(ay, by, p); z = cur > 0 ? zoom : lerp(1, zoom, p);
  }
  // 镜头在卡片里推近：卡片大小不变，内容放大，句子移到卡片中间；平移量夹住，不露出截图外的空白
  const lim = (c: number) => c * (1 - 1 / z);
  const tx = cl(w / 2 - fx, -lim(w / 2), lim(w / 2)), ty = cl(h / 2 - fy, -lim(h / 2), lim(h / 2));
  const mapY = (py: number) => h / 2 + z * (py - h / 2 + ty); // 截图里的点 → 卡片上的位置
  return (
    <div style={{ position: 'relative', width: w, height: h, opacity: cl(t / 0.2), transform: `translateY(${(1 - appear) * 50 + Math.sin(T * 1.1) * 3}px)` }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: radius, overflow: 'hidden', boxShadow: '0 40px 100px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)' }}>
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${z}) translate(${tx}px, ${ty}px)`, transformOrigin: '50% 50%' }}>
          <Img src={staticFile(src)} style={{ width: w, height: h, display: 'block' }} />
          {/* 没被划到的部分轻轻压暗，焦点在句子上 */}
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.22)', opacity: cur >= 0 ? smooth((t - marks[0]!.at + 0.3) / 0.4) : 0 }} />
          {marks.map((m, i) => {
            const [x, y, bw, bh] = m.box;
            const p = outCubic((t - m.at) / 0.55);
            if (p <= 0) return null;
            const c = m.color ?? EC.gold;
            return (
              <React.Fragment key={i}>
                {/* 荧光笔从左往右刷过 + 下划线 */}
                <div style={{ position: 'absolute', left: x * s - 6, top: y * s - 4, width: (bw * s + 12) * p, height: bh * s + 8, borderRadius: 6, background: c, mixBlendMode: 'multiply', opacity: 0.85 }} />
                <div style={{ position: 'absolute', left: x * s - 6, top: y * s + bh * s + 3, width: (bw * s + 12) * p, height: 3, borderRadius: 2, background: c }} />
              </React.Fragment>
            );
          })}
        </div>
      </div>
      {/* 译文 / 点评：浮字 + 引线，放在卡片外侧，高度对准推近后的句子；多条时自动错开，不叠在一起 */}
      {(() => {
        let lastY = -999;
        return marks.map((m, i) => {
          if (!m.note) return null;
          const nt = t - m.at - 0.45;
          if (nt < 0) return null;
          const [, y, , bh] = m.box;
          let ny = mapY((y + bh / 2) * s);
          if (ny < lastY + 70) ny = lastY + 70;
          lastY = ny;
          const right = (m.side ?? 'right') === 'right';
          const lineW = 70 * outCubic(nt / 0.3);
          return (
            <div key={i} style={{ position: 'absolute', top: ny - 26, [right ? 'left' : 'right']: w + 20, display: 'flex', alignItems: 'center', flexDirection: right ? 'row' : 'row-reverse', gap: 14, whiteSpace: 'nowrap' }}>
              <div style={{ width: lineW, height: 2, background: m.color ?? EC.gold, opacity: 0.8 }} />
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', inset: '-30px -40px', background: 'radial-gradient(closest-side, rgba(10,11,14,0.6), transparent)', zIndex: -1 }} />
                <Reveal text={m.note} t={nt - 0.15} size={40} role="title" color={m.color ?? EC.ink} T={T} by="char" />
              </div>
            </div>
          );
        });
      })()}
      {source ? (
        <div style={{ position: 'absolute', left: 0, top: -50, fontFamily: FONT('code'), fontSize: 22, color: EC.sub, opacity: cl((t - 0.3) / 0.3) }}>{source}</div>
      ) : null}
    </div>
  );
};

// ── 时间轴证据链 ──
// events：按"出场顺序"写，不一定按日期顺序；date 用 'MM/DD'，pos 是它在轴上的位置（0–1，按日期算好）；
// at = 播放头到达、卡片弹出的秒；如果某个事件的 pos 比前一个小，播放头会"倒带"回去（显示 ◀◀）。
export type TLEvent = { date: string; pos: number; at: number; title: string; sub?: string; color?: string; thumb?: React.ReactNode; up?: boolean };
export const Timeline: React.FC<{
  t: number; events: TLEvent[]; w?: number; ticks?: string[]; gatherAt?: number; conclusion?: string; T?: number;
}> = ({ t, events, w = 1500, ticks = [], gatherAt, conclusion, T = 0 }) => {
  if (t < -0.01) return null;
  const axisY = 330;
  const draw = outCubic(t / 0.8);
  // 播放头位置：在相邻两个事件之间移动（移动用 0.6 秒，提前出发）
  let head = 0, rewinding = false;
  events.forEach((e, i) => {
    const prev = i > 0 ? events[i - 1]!.pos : 0;
    const p = smooth((t - (e.at - 0.6)) / 0.6);
    if (t >= e.at - 0.6) { head = lerp(prev, e.pos, p); rewinding = e.pos < prev && p < 1; }
  });
  const g = gatherAt !== undefined ? smooth((t - gatherAt) / 0.7) : 0;
  // 卡片自动避让：按出场顺序摆，先试指定 / 交替的一侧，撞了就试另一侧，两边都撞就横向挪开
  const cardW = 260, gap = 16;
  const place: { up: boolean; dx: number }[] = [];
  const taken: { up: boolean; l: number; r: number }[] = [];
  events.forEach((e, i) => {
    const x = e.pos * w;
    const pref = e.up ?? i % 2 === 0;
    const hit = (up: boolean, l: number) => taken.find((k) => k.up === up && l < k.r + gap && l + cardW > k.l - gap);
    let best = { up: pref, dx: 0, cost: Infinity };
    for (const up of [pref, !pref]) {
      for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        const dx = d * 70, l = x - cardW / 2 + dx;
        if (!hit(up, l)) { const cost = Math.abs(dx) + (up === pref ? 0 : 50); if (cost < best.cost) best = { up, dx, cost }; break; }
      }
    }
    place.push({ up: best.up, dx: best.dx });
    taken.push({ up: best.up, l: x - cardW / 2 + best.dx, r: x + cardW / 2 + best.dx });
  });
  return (
    <div style={{ position: 'relative', width: w, height: 640 }}>
      {/* 轴线 + 刻度 */}
      <div style={{ position: 'absolute', left: 0, top: axisY, width: w * draw, height: 3, borderRadius: 2, background: 'rgba(230,233,238,0.3)', opacity: 1 - g }} />
      <div style={{ position: 'absolute', left: 0, top: axisY, width: w * head * draw, height: 3, borderRadius: 2, background: EC.gold, boxShadow: `0 0 12px ${EC.gold}`, opacity: 1 - g }} />
      {ticks.map((tk, i) => {
        const x = (i / Math.max(1, ticks.length - 1)) * w;
        return (
          <div key={i} style={{ position: 'absolute', left: x - 40, width: 80, top: axisY + 16, textAlign: 'center', fontFamily: FONT('code'), fontSize: 18, color: EC.sub, opacity: cl(draw * 3 - i * 0.15) * (1 - g) }}>
            <div style={{ width: 2, height: 10, background: 'rgba(230,233,238,0.3)', margin: '-14px auto 6px' }} />{tk}
          </div>
        );
      })}
      {/* 播放头 */}
      {t > 0.5 ? (
        <div style={{ position: 'absolute', left: head * w - 2, top: axisY - 40, width: 4, height: 80, borderRadius: 2, background: '#fff', opacity: 1 - g, boxShadow: '0 0 16px rgba(255,255,255,0.6)' }}>
          {rewinding ? <div style={{ position: 'absolute', left: -60, top: -46, fontFamily: FONT('title'), fontSize: 30, color: EC.gold, whiteSpace: 'nowrap', textShadow: SHADOW }}>◀◀ 倒带</div> : null}
        </div>
      ) : null}
      {/* 事件：节点 + 卡片（上下交替，避免挤） */}
      {events.map((e, i) => {
        const et = t - e.at;
        if (et < 0) return null;
        const c = e.color ?? EC.ice;
        const { up, dx } = place[i]!;
        const pop = outBack(et / 0.45, 1.3);
        const x = e.pos * w;
        // 收拢：所有卡片飞向中心并缩小、变暗
        const cx = lerp(x - cardW / 2 + dx, w / 2 - cardW / 2 + (i - (events.length - 1) / 2) * 40, g);
        const cy = lerp(up ? axisY - 60 - 210 : axisY + 70, axisY - 140, g);
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: x - 10, top: axisY - 8, width: 20, height: 20, borderRadius: 10, background: c, transform: `scale(${pop})`, opacity: 1 - g, boxShadow: `0 0 14px ${c}` }} />
            <div style={{ position: 'absolute', left: x - 1, top: up ? axisY - 60 : axisY + 12, width: 2, height: 48 * cl(et / 0.3), background: c, opacity: 0.7 * (1 - g) }} />
            <div style={{ position: 'absolute', left: cx, top: cy, width: cardW, transform: `scale(${pop * lerp(1, 0.7, g)}) rotate(${g * (i - events.length / 2) * 3}deg)`, transformOrigin: up ? '50% 100%' : '50% 0',
              opacity: cl(et / 0.15) * lerp(1, 0.5, g), filter: g > 0 ? `blur(${g * 2}px)` : undefined }}>
              <div style={{ borderRadius: 14, background: 'rgba(22,24,28,0.94)', border: `1px solid ${c}55`, boxShadow: '0 20px 50px rgba(0,0,0,0.5)', padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ fontFamily: FONT('code'), fontSize: 22, color: c, fontWeight: 700 }}>{e.date}</span>
                  <span style={{ fontFamily: FONT('title'), fontSize: 26, color: EC.ink }}>{e.title}</span>
                </div>
                {e.sub ? <div style={{ fontFamily: FONT('info'), fontWeight: 700, fontSize: 18, color: EC.sub, marginTop: 6 }}>{e.sub}</div> : null}
                {e.thumb ? <div style={{ marginTop: 10, borderRadius: 8, overflow: 'hidden' }}>{e.thumb}</div> : null}
              </div>
            </div>
          </React.Fragment>
        );
      })}
      {/* 结论 */}
      {conclusion && gatherAt !== undefined && t > gatherAt + 0.5 ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: axisY - 40, display: 'flex', justifyContent: 'center' }}>
          <Emph text={conclusion} t={t - gatherAt - 0.5} size={84} T={T} />
        </div>
      ) : null}
    </div>
  );
};
