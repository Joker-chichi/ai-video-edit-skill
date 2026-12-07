"""把下载的原始音效整理成 音效库：分类、裁静音、限长、统一响度、算指标。

用法（在你的音效库根目录下）：python -I tools/build_lib.py
输入：_download/mixkit/*.wav（文件名 <挑选组>_<编号>.wav）、_download/kenney/<包>/**.ogg
输出：lib/<类>/<类>_NN.wav（48k 立体声 16bit）、lib/index.json、lib/来源与授权.md
只用 ffmpeg 解码，不执行下载目录里的任何东西。
"""
import json
import os
import re
import subprocess
import sys

import numpy as np  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DL = os.path.join(ROOT, "_download")
LIB = os.path.join(ROOT, "lib")
SR = 48000
TARGET_RMS_DB = -16.0  # 100ms 窗最响处统一到这里；轻重交给铺音效时的分级增益
PEAK_CEIL_DB = -1.0

# 每类：中文名、最长秒数、用途
CATS = {
    "whoosh": ("转场呼啸", 2.0, "跳切、段落切换、镜头飞过去、元素飞入"),
    "impact": ("重击", 3.5, "结论、大字砸下、开头断言"),
    "riser": ("上扬", 6.0, "揭晓前 1–2 秒，结尾接重击"),
    "up": ("短上扬", 0.6, "小元素升起、数字上跳"),
    "rewind": ("倒带", 2.5, "回顾、时间轴倒带"),
    "scratch": ("唱片刹车", 1.5, "反转、打断、但是"),
    "glitch": ("故障", 1.5, "出错、AI 翻车、科技感转场"),
    "censor": ("消音哔", 1.5, "敏感词"),
    "ding": ("叮", 2.5, "重点句、关键词出现"),
    "sparkle": ("闪耀", 2.5, "新品亮相、高光、变好了"),
    "correct": ("正确", 2.0, "对、通过、盲测揭晓"),
    "wrong": ("错误", 2.0, "错、失败"),
    "notify": ("通知", 1.5, "消息、Bot 找你、提示"),
    "tick": ("倒计时滴答", 4.0, "倒计时、等待"),
    "pop": ("啵", 0.8, "字幕贴纸、标签、卡片弹出"),
    "appear": ("弹出", 0.8, "界面窗口、面板出现"),
    "dismiss": ("收起", 0.8, "界面窗口、面板消失、清场"),
    "click": ("点击", 0.6, "按钮、鼠标、选择"),
    "toggle": ("开关", 0.6, "开关拨动"),
    "typing": ("打字", 5.0, "打字机文字、写代码、输入提示词"),
    "camera": ("快门", 1.2, "截图出现"),
    "paper": ("纸张翻页", 1.5, "文档、报告、翻页"),
    "flip": ("翻牌", 1.0, "翻牌揭晓、卡片滑入"),
    "stamp": ("盖章敲击", 1.2, "盖章、定论"),
    "boing": ("弹簧", 1.5, "俏皮弹出"),
    "question": ("疑问", 1.5, "提问、你是不是也……"),
    "suspense": ("悬念", 6.0, "反转前、等待揭晓"),
    "heartbeat": ("心跳", 5.0, "紧张、续命"),
    "joke": ("包袱鼓点", 2.5, "自嘲、包袱"),
    "drumroll": ("鼓点滚奏", 5.0, "揭晓前"),
    "win": ("成就", 3.0, "达成、通关"),
    "applause": ("掌声", 5.0, "结尾、成就"),
    "cricket": ("冷场", 4.0, "尴尬、冷场"),
    "gasp": ("倒吸气", 1.5, "震惊（慎用）"),
    "coin": ("金币到账", 2.5, "价格、省钱、充值"),
    "lock": ("上锁", 1.5, "权限、封号、锁住"),
    "glass": ("玻璃", 2.5, "破防、碎裂、碰杯"),
    "robot": ("机器人", 2.5, "AI、Agent"),
    "power": ("启动", 2.0, "上线、开机、能量充满"),
    "scan": ("扫描", 1.5, "扫码、识别"),
    "scroll": ("滚动", 1.0, "列表滚动"),
}

# Mixkit：挑选组名 → 类；个别编号细分
MIX_OVERRIDE = {
    **{i: "correct" for i in (957, 947, 949, 2870, 952)},
    **{i: "wrong" for i in (950, 3219, 2964, 2876, 896)},
    **{i: "suspense" for i in (942, 665, 685)},
    494: "heartbeat", 555: "win", 566: "drumroll", 1780: "cricket",
    **{i: "joke" for i in (579, 578, 2893)},
    **{i: "applause" for i in (3035, 485)},
    **{i: "gasp" for i in (964, 966)},
    **{i: "coin" for i in (1993, 1936, 1999)},
    **{i: "lock" for i in (2852, 2854, 2849)},
    **{i: "glass" for i in (759, 2836)},
    **{i: "robot" for i in (1419, 1416, 1406, 2953)},
    2602: "power", 1073: "scan",
}

# Kenney：包/文件名前缀 → 类（只收这些，其余不入库）
KENNEY_RULES = [
    ("interface-sounds", r"^(click|select|tick)_", "click"),
    ("interface-sounds", r"^(switch|toggle)_", "toggle"),
    ("interface-sounds", r"^maximize_", "appear"),
    ("interface-sounds", r"^(minimize|close|back)_", "dismiss"),
    ("interface-sounds", r"^(drop|pluck|open)_", "pop"),
    ("interface-sounds", r"^error_", "wrong"),
    ("interface-sounds", r"^confirmation_", "correct"),
    ("interface-sounds", r"^question_", "question"),
    ("interface-sounds", r"^(glass|bong)_", "ding"),
    ("interface-sounds", r"^glitch_", "glitch"),
    ("interface-sounds", r"^scroll_", "scroll"),
    ("interface-sounds", r"^scratch_", "paper"),
    ("ui-audio", r"^(click|mouseclick|mouserelease)", "click"),
    ("ui-audio", r"^rollover", "pop"),
    ("ui-audio", r"^switch(1|5|9|13|17|21|25|29|33)\b", "toggle"),
    ("impact-sounds", r"^impact(Wood|Plank)_", "stamp"),
    ("impact-sounds", r"^impactPlate_heavy", "stamp"),
    ("impact-sounds", r"^impact(Soft|Punch)_heavy", "impact"),
    ("impact-sounds", r"^impactBell_heavy", "ding"),
    ("impact-sounds", r"^impactGlass_", "glass"),
    ("digital-audio", r"^powerUp", "power"),
    ("digital-audio", r"^(phaserUp|highUp)", "up"),
    ("digital-audio", r"^(threeTone|twoTone|tone|pepSound)", "notify"),
    ("digital-audio", r"^(zap|phaseJump)", "glitch"),
    ("casino-audio", r"^card-(place|slide|fan|shove)", "flip"),
    ("casino-audio", r"^chips-(stack|handle|collide)", "coin"),
    ("rpg-audio", r"^book(Flip|Open|Close|Place)", "paper"),
    ("rpg-audio", r"^handleCoins", "coin"),
    ("rpg-audio", r"^metal(Latch|Click)", "lock"),
    ("sci-fi-sounds", r"^computerNoise", "robot"),
    ("sci-fi-sounds", r"^forceField", "power"),
    ("sci-fi-sounds", r"^lowFrequency_explosion", "impact"),
]


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def env(x: np.ndarray, win: float) -> np.ndarray:
    m = np.abs(x).max(axis=1)
    n = max(1, int(win * SR))
    return np.sqrt(np.convolve(m ** 2, np.ones(n) / n, mode="same"))


def process(x: np.ndarray, max_len: float):
    peak = np.abs(x).max()
    if peak < 1e-4:
        return None, None
    # 手机外放是单声道：左右相位相反的素材合成单声道会变小，这种只留一个声道
    st = np.sqrt((x ** 2).mean())
    if np.sqrt((x.mean(axis=1) ** 2).mean()) < st * 10 ** (-4 / 20):
        ch = int(np.argmax((x ** 2).sum(axis=0)))
        x = np.repeat(x[:, ch:ch + 1], 2, axis=1)
    a = np.abs(x).max(axis=1)
    on = np.where(a > peak * 0.03)[0]
    start = max(0, on[0] - int(0.005 * SR))
    e = env(x, 0.02)
    tail = np.where(e > e.max() * 0.003)[0]
    end = min(len(x), tail[-1] + int(0.03 * SR))
    y = x[start:end]
    capped = len(y) > max_len * SR
    if capped:
        y = y[: int(max_len * SR)]
    fade = int((0.15 * len(y)) if capped else min(len(y) * 0.1, 0.03 * SR))
    if fade > 1:
        y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    r = env(y, 0.1).max()
    g = 10 ** (TARGET_RMS_DB / 20) / max(r, 1e-6)
    g = min(g, 10 ** (PEAK_CEIL_DB / 20) / np.abs(y).max())
    y = (y * g).astype(np.float32)
    return y, metrics(y, capped)


def metrics(y: np.ndarray, capped: bool) -> dict:
    e = env(y, 0.01)
    pk = int(e.argmax())
    m = y.mean(axis=1)
    spec = np.abs(np.fft.rfft(m * np.hanning(len(m))))
    f = np.fft.rfftfreq(len(m), 1 / SR)
    tot = spec.sum() + 1e-9
    band = lambda lo, hi: float(spec[(f >= lo) & (f < hi)].sum() / tot)  # noqa: E731
    return {
        "dur": round(len(y) / SR, 3),
        "peakAt": round(pk / SR, 3),  # 最响那一刻：whoosh/riser 用它对准画面
        "attack": round(int(np.argmax(e > e.max() * 0.5)) / SR, 3),
        "centroid": int((spec * f).sum() / tot),
        "low": round(band(0, 250), 2), "mid": round(band(250, 4000), 2), "high": round(band(4000, 24000), 2),
        "peakDb": round(float(20 * np.log10(np.abs(y).max() + 1e-9)), 1),
        "capped": capped,
    }


def write_wav(path: str, y: np.ndarray):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s16le", path], input=y.tobytes(), check=True)


def collect():
    items = []
    names = {}
    cat_path = os.path.join(ROOT, "catalog_mixkit.tsv")
    for line in open(cat_path, encoding="utf8"):
        p = line.rstrip("\n").split("\t")
        if len(p) >= 2:
            names[p[0]] = p[1]
    for fn in sorted(os.listdir(os.path.join(DL, "mixkit"))):
        m = re.match(r"([a-z]+)_(\d+)\.wav$", fn)
        if not m:
            continue
        grp, i = m.group(1), int(m.group(2))
        cat = MIX_OVERRIDE.get(i, grp)
        if cat not in CATS:
            print(f"跳过（无类）：{fn}")
            continue
        items.append({"cat": cat, "src": os.path.join(DL, "mixkit", fn), "source": "Mixkit",
                      "license": "Mixkit Sound Effects Free License", "id": i, "name": names.get(str(i), ""),
                      "url": f"https://mixkit.co/free-sound-effects/ (#{i})"})
    for pack, rx, cat in KENNEY_RULES:
        base = os.path.join(DL, "kenney", pack)
        for dp, _, fs in os.walk(base):
            for fn in sorted(fs):
                if fn.lower().endswith((".ogg", ".wav")) and re.search(rx, fn):
                    items.append({"cat": cat, "src": os.path.join(dp, fn), "source": f"Kenney {pack}",
                                  "license": "CC0 1.0", "id": None, "name": os.path.splitext(fn)[0],
                                  "url": f"https://kenney.nl/assets/{pack}"})
    return items


def main():
    items = collect()
    seen = set()
    uniq = []
    for it in items:  # 同一文件被多条规则命中只收一次
        if it["src"] not in seen:
            seen.add(it["src"])
            uniq.append(it)
    count = {}
    index = []
    for it in uniq:
        cat = it["cat"]
        y, mt = process(decode(it["src"]), CATS[cat][1])
        if y is None:
            print(f"静音跳过：{it['src']}")
            continue
        count[cat] = count.get(cat, 0) + 1
        rel = f"{cat}/{cat}_{count[cat]:02d}.wav"
        os.makedirs(os.path.join(LIB, cat), exist_ok=True)
        write_wav(os.path.join(LIB, rel), y)
        index.append({"file": rel, "cat": cat, "source": it["source"], "license": it["license"],
                      "id": it["id"], "name": it["name"], "url": it["url"], **mt})
    json.dump({"cats": {k: {"zh": v[0], "maxLen": v[1], "use": v[2]} for k, v in CATS.items()}, "sounds": index},
              open(os.path.join(LIB, "index.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    with open(os.path.join(LIB, "来源与授权.md"), "w", encoding="utf8") as f:
        f.write("# 音效来源与授权\n\n- Mixkit：Mixkit Sound Effects Free License，可商用、不用署名（https://mixkit.co/license/）。\n"
                "- Kenney：CC0 1.0 公有领域，可商用、不用署名（https://kenney.nl）。\n\n"
                "所有文件都裁过静音、限过长度、统一过响度（100ms 最响处 -16 dBFS，峰值不超过 -1 dBFS）。\n\n"
                "| 文件 | 来源 | 原名 | 编号 | 秒 |\n|---|---|---|---|---:|\n")
        for s in index:
            f.write(f"| {s['file']} | {s['source']} | {s['name']} | {s['id'] or ''} | {s['dur']} |\n")
    for k in CATS:
        print(f"{k:10s} {CATS[k][0]:6s} {count.get(k, 0)}")
    print(f"共 {len(index)} 个")


if __name__ == "__main__":
    main()
