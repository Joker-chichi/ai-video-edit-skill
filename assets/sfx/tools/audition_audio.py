"""按试听卷时间表把音效拼成一条音轨（48k 立体声），和无声画面合成用。用法：python -I audition_audio.py <sfxAudition.json> <out.wav>"""
import json, os, subprocess, sys
import numpy as np
_LOCAL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")
LIB = os.environ.get("SFX_LIB") or _LOCAL
SR = 48000
d = json.load(open(sys.argv[1], encoding="utf8"))
buf = np.zeros((int(d["total"] * SR) + SR, 2), np.float32)
for it in d["items"]:
    if it["type"] != "snd":
        continue
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(LIB, it["file"]), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, np.float32).reshape(-1, 2)
    s = int(round(it["start"] * 30)) * SR // 30  # 和画面同一帧起
    buf[s:s + len(y)] += y
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", sys.argv[2]], input=buf.tobytes(), check=True)
print("ok", round(len(buf) / SR, 1), "s")
