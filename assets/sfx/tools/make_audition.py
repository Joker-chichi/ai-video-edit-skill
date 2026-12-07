"""生成试听卷数据：每个音效的出场时间、波形包络（画在卡片上）。输出到 argv[1]（json）。"""
import json, os, subprocess, sys
import numpy as np
_LOCAL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")
LIB = os.environ.get("SFX_LIB") or _LOCAL
ORDER = ["whoosh", "impact", "riser", "up", "rewind", "scratch", "glitch", "censor",
         "ding", "sparkle", "correct", "wrong", "notify", "tick",
         "pop", "appear", "dismiss", "click", "toggle", "typing", "camera", "paper", "flip", "stamp", "boing", "scroll",
         "question", "suspense", "heartbeat", "drumroll", "joke", "win", "applause", "cricket", "gasp",
         "coin", "lock", "glass", "robot", "power", "scan"]
d = json.load(open(os.path.join(LIB, "index.json"), encoding="utf8"))
by = {}
for s in d["sounds"]:
    by.setdefault(s["cat"], []).append(s)
assert set(by) <= set(ORDER), set(by) - set(ORDER)
INTRO, GAP = 1.4, 0.45
t = 0.0
out = []
for ci, c in enumerate(ORDER):
    ss = by.get(c, [])
    meta = d["cats"][c]
    out.append({"type": "cat", "cat": c, "zh": meta["zh"], "use": meta["use"], "n": len(ss), "ci": ci + 1, "start": round(t, 3), "len": INTRO})
    t += INTRO
    for s in ss:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(LIB, s["file"]), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
        x = np.abs(np.frombuffer(raw, np.float32))
        env = [round(float(a.max()) if len(a) else 0.0, 3) for a in np.array_split(x, 48)]
        ln = max(0.8, s["dur"] + GAP)
        out.append({"type": "snd", "cat": c, "zh": meta["zh"], "file": s["file"], "name": s["name"], "source": s["source"],
                    "dur": s["dur"], "peakAt": s["peakAt"], "env": env, "start": round(t, 3), "len": round(ln, 3)})
        t += ln
json.dump({"total": round(t + 1, 2), "items": out}, open(sys.argv[1], "w", encoding="utf8"), ensure_ascii=False)
print(f"总长 {t/60:.1f} 分钟，{sum(1 for o in out if o['type']=='snd')} 个音效")
