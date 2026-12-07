"""lib/index.json（+ lib/rejects.txt 里你听过不要的编号）→ sfxIndex.json，给 sfxPlan.js / Sfx.tsx 用。"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(ROOT, "lib")
d = json.load(open(os.path.join(LIB, "index.json"), encoding="utf8"))
rej_path = os.path.join(LIB, "rejects.txt")
rejects = set()
if os.path.exists(rej_path):
    rejects = {l.split("#")[0].strip() for l in open(rej_path, encoding="utf8")} - {""}
cats = {k: {"zh": v["zh"], "items": []} for k, v in d["cats"].items()}
for s in d["sounds"]:
    sid = os.path.basename(s["file"])[:-4]
    if sid in rejects:
        continue
    cats[s["cat"]]["items"].append({"f": s["file"], "d": s["dur"], "p": s["peakAt"]})
json.dump({"cats": cats}, open(os.path.join(ROOT, "sfxIndex.json"), "w", encoding="utf8"), ensure_ascii=False)
print(f"入索引 {sum(len(c['items']) for c in cats.values())} 个，剔除 {len(rejects)} 个")
