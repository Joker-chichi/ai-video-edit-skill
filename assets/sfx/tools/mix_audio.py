"""离线混音：人声 + 按计划铺的音效 → 一条音轨（代替 Remotion 里的 <Audio>/<SfxTrack>）。

为什么：长片里放几百个音频元素会占满浏览器连接，字体等资源加载不出来，渲染卡死。
做法：画面用 withAudio=false 渲；声音用这个脚本按 dump_plan.mjs 的同一份计划混。

用法：python -I mix_audio.py <plan.json> <人声.wav> <输出.wav> [--dur 秒]
  音高变化用重采样实现（和 Remotion toneFrequency 一样是 ±3–5%，时长跟着变一点点，听不出来）。
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np  # noqa: E402

_LOCAL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")
LIB = os.environ.get("SFX_LIB") or _LOCAL
SR = 48000


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def repitch(y: np.ndarray, pitch: float) -> np.ndarray:
    if abs(pitch - 1) < 1e-4:
        return y
    n = int(len(y) / pitch)
    src = np.arange(n) * pitch
    return np.stack([np.interp(src, np.arange(len(y)), y[:, c]) for c in range(2)], axis=1).astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("plan")
    ap.add_argument("voice")
    ap.add_argument("out")
    ap.add_argument("--dur", type=float, default=0)
    a = ap.parse_args()
    plan = json.load(open(a.plan, encoding="utf8"))
    voice = decode(a.voice)
    length = int(a.dur * SR) if a.dur else len(voice)
    mix = np.zeros((length, 2), np.float32)
    n = min(length, len(voice))
    mix[:n] += voice[:n]
    for p in plan:
        y = decode(os.path.join(LIB, p["file"]))
        if p.get("cut"):
            y = y[: int(p["dur"] * SR)].copy()
            f = min(len(y), int(0.12 * SR))
            y[-f:] *= np.linspace(1, 0, f)[:, None]
        y = repitch(y, p["pitch"]) * p["vol"]
        s = int(round(p["start"] * 30)) * SR // 30  # 和画面同一帧起
        if s < 0:
            y, s = y[-s:], 0
        e = min(length, s + len(y))
        if e > s:
            mix[s:e] += y[: e - s]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", a.out],
                   input=mix.tobytes(), check=True)
    print(f"ok {len(plan)} 个音效，{length / SR:.1f} 秒，峰值 {20 * np.log10(np.abs(mix).max() + 1e-9):.1f} dBFS")


if __name__ == "__main__":
    main()
