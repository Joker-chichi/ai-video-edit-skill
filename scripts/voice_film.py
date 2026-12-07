"""按剪辑表（PIECES）把增强人声拼成成片时间轴的人声轨。
用法：python voice_film.py <render 目录> [--douyin] [--in 人声.wav] [--out voice_film.wav]
- PIECES 直接从 src/core.tsx 或 src/timeline.ts 读（和 cutcheck 用同一个解析器），不再手抄一份。
- talk = 截取口播；gap = 插入静音；orig = 插入原片，人声这里放静音（原片声音另外混）。
- 只在真正的接缝做 30ms 淡入淡出（video-use 的硬规则，防"啪"声）；同一条口播连续播放的地方不动。
"""
import argparse
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cutcheck import load_pieces  # noqa: E402

SR = 48000
FADE = 0.03


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('render')
    ap.add_argument('--douyin', action='store_true')
    ap.add_argument('--in', dest='src')
    ap.add_argument('--out')
    a = ap.parse_args()
    render = Path(a.render)
    src = Path(a.src) if a.src else render / 'public' / 'voice.wav'
    out = Path(a.out) if a.out else render / ('voice_film_douyin.wav' if a.douyin else 'voice_film.wav')
    pieces, total = load_pieces(render, a.douyin)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.float32).reshape(-1, 2)
    n = int(FADE * SR)
    segs, seams = [], 0
    for i, p in enumerate(pieces):
        if p['k'] != 'talk':
            d = p['d'] if p['k'] == 'gap' else p['e'] - p['s']
            segs.append(np.zeros((int(round(d * SR)), 2), np.float32))
            continue
        s, e = int(round(p['s'] * SR)), int(round(p['e'] * SR))
        seg = v[s:e].copy()
        prev = pieces[i - 1] if i else None
        nxt = pieces[i + 1] if i + 1 < len(pieces) else None
        if not (prev and prev['k'] == 'talk' and abs(prev['e'] - p['s']) < 1e-6):
            seg[:n] *= np.linspace(0, 1, n)[:, None]; seams += 1
        if not (nxt and nxt['k'] == 'talk' and abs(nxt['s'] - p['e']) < 1e-6):
            seg[-n:] *= np.linspace(1, 0, n)[:, None]; seams += 1
        segs.append(seg)
    y = np.concatenate(segs)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', str(out)],
                   input=y.tobytes(), check=True)
    print(f'{out}  时长 {len(y) / SR:.2f}s（剪辑表 {total:.2f}s），淡变 {seams} 处')


if __name__ == '__main__':
    main()
