"""音效时间线检查：把每个音效和人声画在一张图上，并自动查四类问题。

用法：python -I sfx_timeline.py <plan.json> <人声音频> <输出.png> [--stem 音效单轨.wav]
  plan.json 由 dump_plan.cjs 生成（和 Remotion 里实际铺的一致）。
查的问题：
  盖人声：说话时音效最响 100ms 比人声高太多（主动作 > +9 dB，配角 > +3 dB，环境 > -3 dB；
          以一版认可过的混音为准，那时主动作约 +7 dB；两边都先去掉 120Hz 以下再比）
  太密：任意 4 秒里主动作超过 3 个
  撞车：两个主动作相隔不到 0.25 秒
  重复：同一个文件 8 秒内用了两次
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

_LOCAL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")
LIB = os.environ.get("SFX_LIB") or _LOCAL
SR = 16000
HOP = 0.05
TIER_COLOR = {"main": (233, 184, 114), "support": (143, 169, 204), "ambient": (120, 124, 132)}
FONT = os.environ.get("SFX_FONT", r"C:\Windows\Fonts\msyh.ttc")  # 画检查图用的中文字体，非 Windows 改这里


def decode(path, sr=SR, weight=False):
    af = ["-af", "highpass=f=120"] if weight else []  # 查"盖人声"时去掉 120Hz 以下，低频闷响不算太吵
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), *af, "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def rms_db(x):
    n = int(HOP * SR)
    m = len(x) // n
    r = np.sqrt((x[: m * n].reshape(m, n) ** 2).mean(axis=1) + 1e-10)
    return 20 * np.log10(r)


def build_stem(plan, length, weight=False):
    stem = np.zeros(length, np.float32)
    for p in plan:
        y = decode(os.path.join(LIB, p["file"]), weight=weight) * p["vol"]
        if p.get("cut"):
            y = y[: int(p["dur"] * SR)]
        s = int(round(p["start"] * SR))
        if s < 0:
            y, s = y[-s:], 0
        e = min(length, s + len(y))
        if e > s:
            stem[s:e] += y[: e - s]
    return stem


def check(plan, voice_db, sfx_parts):
    warn = []
    mains = [p for p in plan if p["tier"] == "main"]
    for i, p in enumerate(plan):
        a = int(max(0, p["start"] + max(0.0, p["peakAt"] - 0.1)) / HOP)
        b = a + max(2, int(0.3 / HOP))
        v = voice_db[a:b]
        s = sfx_parts[i][a:b]
        if len(v) and len(s):
            speaking = v > -38
            if speaking.any():
                diff = float((s[speaking] - v[speaking]).max())
                # 标准来自一版认可过的混音：旧库 ×0.55 时主动作最响 100ms 约比人声高 7 dB
                lim = {"main": 9, "support": 3, "ambient": -3}[p["tier"]]
                if diff > lim:
                    warn.append((p["at"], f"盖人声 {p['cat']} 比人声{'+' if diff >= 0 else ''}{diff:.0f}dB"))
    for p in mains:
        n = sum(1 for q in mains if p["at"] <= q["at"] < p["at"] + 4)
        if n > 3:
            warn.append((p["at"], f"太密 4 秒内 {n} 个主动作"))
    for p, q in zip(mains, mains[1:]):
        if q["at"] - p["at"] < 0.25:
            warn.append((q["at"], "撞车 两个主动作太近"))
    for i, p in enumerate(plan):
        for q in plan[i + 1:]:
            if q["at"] - p["at"] > 8:
                break
            if q["file"] == p["file"]:
                warn.append((q["at"], f"重复 {p['file']}"))
    # 同一时刻同一条警告只留一条
    seen, out = set(), []
    for w in sorted(warn):
        k = (round(w[0], 1), w[1].split()[0])
        if k not in seen:
            seen.add(k)
            out.append(w)
    return out


def draw(plan, voice_db, stem_db, warns, zh, out_png, row_sec=15, px=110):
    dur = len(voice_db) * HOP
    rows = int(np.ceil(dur / row_sec))
    RH, W = 400, row_sec * px + 120
    img = Image.new("RGB", (W, rows * RH + 60), (10, 11, 14))
    d = ImageDraw.Draw(img)
    f_s = ImageFont.truetype(FONT, 16)
    f_m = ImageFont.truetype(FONT, 22)
    d.text((20, 16), f"音效时间线 · {len(plan)} 个音效 · {len(warns)} 条提醒（灰=人声，橙=主动作，蓝=配角，深灰=环境，红=提醒）", fill=(230, 233, 238), font=f_m)
    for r in range(rows):
        y0 = 60 + r * RH + 70  # 上面 70px 留给提醒
        mid = y0 + 120
        t0 = r * row_sec
        d.text((10, mid - 10), f"{t0:.0f}s", fill=(129, 133, 141), font=f_s)
        for s in range(row_sec + 1):
            x = 80 + s * px
            d.line([(x, y0 + 30), (x, y0 + 210)], fill=(28, 30, 34) if s % 5 else (45, 48, 54))
        for k in range(int(row_sec / HOP)):
            i = int(t0 / HOP) + k
            if i >= len(voice_db):
                break
            x = 80 + k * HOP * px
            hv = max(0.0, (voice_db[i] + 60) / 60) * 80
            hs = max(0.0, (stem_db[i] + 60) / 60) * 80
            d.line([(x, mid - hv), (x, mid + hv)], fill=(70, 74, 80), width=2)
            if hs > 1:
                d.line([(x + 1, mid - hs), (x + 1, mid + hs)], fill=(143, 169, 204), width=1)
        lane = 0
        for p in plan:
            if not (t0 <= p["at"] < t0 + row_sec):
                continue
            x = 80 + (p["at"] - t0) * px
            c = TIER_COLOR[p["tier"]]
            d.line([(x, y0 + 26), (x, y0 + 214)], fill=c, width=2 if p["tier"] == "main" else 1)
            xs = 80 + (p["start"] - t0) * px
            d.line([(xs, y0 + 214), (x, y0 + 214)], fill=c, width=3)
            ly = y0 + 218 + (lane % 4) * 20
            d.text((x + 3, ly), f"{zh.get(p['cat'], p['cat'])}{os.path.basename(p['file'])[-6:-4]}", fill=c, font=f_s)
            lane += 1
        wl = 0
        for wt, msg in warns:
            if t0 <= wt < t0 + row_sec:
                x = 80 + (wt - t0) * px
                d.polygon([(x - 6, y0 + 20), (x + 6, y0 + 20), (x, y0 + 32)], fill=(225, 80, 80))
                d.line([(x, y0 - 62 + (wl % 3) * 20 + 16), (x, y0 + 20)], fill=(120, 50, 50))
                d.text((x + 4, y0 - 62 + (wl % 3) * 20), f"{wt:.1f}s {msg}", fill=(240, 110, 110), font=f_s)
                wl += 1
    img.save(out_png)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("plan")
    ap.add_argument("voice")
    ap.add_argument("out")
    ap.add_argument("--stem", default="")
    a = ap.parse_args()
    plan = json.load(open(a.plan, encoding="utf8"))
    zh = {k: v["zh"] for k, v in json.load(open(os.path.join(LIB, "index.json"), encoding="utf8"))["cats"].items()}
    voice = decode(a.voice)
    stem = build_stem(plan, len(voice))
    parts = [rms_db(build_stem([p], len(voice), weight=True)) for p in plan]
    vdb, sdb = rms_db(voice), rms_db(stem)
    warns = check(plan, rms_db(decode(a.voice, weight=True)), parts)
    draw(plan, vdb, sdb, warns, zh, a.out)
    if a.stem:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", a.stem],
                       input=stem.tobytes(), check=True)
    print(f"{len(plan)} 个音效，{len(warns)} 条提醒")
    for t, m in warns:
        print(f"  {t:7.2f}s  {m}")


if __name__ == "__main__":
    main()
