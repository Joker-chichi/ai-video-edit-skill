// 音效轨：<SfxTrack cues={CUES} /> 放进合成里就会按 cue 铺音效。
// 每期：你的音效库（SFX_LIB）→ public/sfx/；Sfx.tsx、sfxPlan.mjs、sfxIndex.json → src/。
// 每次随机挑变体（不和上一次同类重复）、音高 ±3–5%、音量 ±1–2 dB；主动作实、配角轻、环境很淡。
// 注意：变调用 toneFrequency，只在渲染时生效，Studio 预览里听不到变调。
import React from 'react';
import { Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import index from './sfxIndex.json';
// @ts-expect-error 纯 JS 模块，检查脚本也用它
import { planSfx as planSfxJs } from './sfxPlan.mjs';
const planSfx = planSfxJs as (c: Cue[], i: unknown, o?: { seed?: number; gain?: number }) => Planned[];

export type SfxCat =
  | 'whoosh' | 'impact' | 'riser' | 'up' | 'rewind' | 'scratch' | 'glitch' | 'censor'
  | 'ding' | 'sparkle' | 'correct' | 'wrong' | 'notify' | 'tick'
  | 'pop' | 'appear' | 'dismiss' | 'click' | 'toggle' | 'typing' | 'camera' | 'paper' | 'flip' | 'stamp' | 'boing' | 'scroll'
  | 'question' | 'suspense' | 'heartbeat' | 'drumroll' | 'joke' | 'win' | 'applause' | 'cricket' | 'gasp'
  | 'coin' | 'lock' | 'glass' | 'robot' | 'power' | 'scan';

export interface Cue {
  at: number; // 动作发生的那一刻（秒）
  cat: SfxCat;
  tier?: 'main' | 'support' | 'ambient';
  align?: 'start' | 'peak';
  size?: 's' | 'm' | 'l';
  pick?: number;
  db?: number;
  len?: number;
  note?: string;
}

export interface Planned {
  at: number; start: number; file: string; cat: string; tier: string; vol: number; pitch: number; dur: number; peakAt: number; note?: string; cut?: boolean;
}

export const planCues = (cues: Cue[], seed = 7, gain = 0.55): Planned[] => planSfx(cues, index, { seed, gain });

export const SfxTrack: React.FC<{ cues: Cue[]; seed?: number; gain?: number; offset?: number }> = ({ cues, seed = 7, gain = 0.55, offset = 0 }) => {
  const { fps } = useVideoConfig();
  const plan = React.useMemo(() => planCues(cues, seed, gain), [cues, seed, gain]);
  return (
    <>
      {plan.map((p, i) => {
        const f0 = Math.round((p.start + offset) * fps);
        const skip = Math.max(0, -f0); // 提前量超过片头时，从音效中间开始放
        return (
          <Sequence key={i} from={Math.max(0, f0)} durationInFrames={Math.ceil(p.dur * fps) + 2} layout="none" name={`sfx ${p.cat}${p.note ? ' ' + p.note : ''}`}>
            <Audio src={staticFile(`sfx/${p.file}`)} toneFrequency={p.pitch} startFrom={skip}
              volume={p.cut ? (f) => p.vol * Math.min(1, Math.max(0, (p.dur * fps - f) / (0.12 * fps))) : p.vol} />
          </Sequence>
        );
      })}
    </>
  );
};
