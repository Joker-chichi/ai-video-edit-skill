"""抓 Mixkit 分类页，输出 id\t标题\t分类 到 stdout。只读网页，不下载音频。"""
import re, sys, urllib.request
UA = {"User-Agent": "Mozilla/5.0"}
ITEM = re.compile(r'item-id-value="(\d+)".*?item-grid-card__title">\s*(.*?)\s*</h2>', re.S)
def get(url):
    try:
        return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read().decode("utf8")
    except Exception as e:
        print(f"# fail {url} {e}", file=sys.stderr); return ""
seen = set()
for cat in sys.argv[1:]:
    for page in (1, 2):
        url = f"https://mixkit.co/free-sound-effects/{cat}/" + ("" if page == 1 else f"?page={page}")
        h = get(url)
        n = 0
        for i, t in ITEM.findall(h):
            if i in seen: continue
            seen.add(i); n += 1
            print(f"{i}\t{t}\t{cat}")
        print(f"# {cat} p{page}: {n}", file=sys.stderr)
        if n == 0: break
