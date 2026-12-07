"""AI 专有名词纠正（词典在 assets/terms/terms.json）。只改字、不改时间；容易误伤的只报告。
用法：python terms.py <subs.json 或 .srt>   → 打印"已改 / 需确认"清单（不写文件）
代码里：from terms import fix_text, hint_text
"""
import json
import re
import sys
from pathlib import Path

DICT = Path(__file__).resolve().parent.parent / 'assets' / 'terms' / 'terms.json'
_D = json.loads(DICT.read_text(encoding='utf-8'))


def _pat(s):
    # 英文按整词匹配（前后不能是字母数字），中文直接匹配
    e = re.escape(s)
    return re.compile(rf'(?<![A-Za-z0-9]){e}(?![A-Za-z0-9])', re.I) if re.search(r'[A-Za-z]', s) else re.compile(e)


_AUTO = [(_pat(f), r['to']) for r in _D['auto'] for f in sorted(r['from'], key=len, reverse=True)]
_CONF = [(_pat(f), r['to'], r.get('unless', []), r.get('why', '')) for r in _D['confirm'] for f in r['from']]


def fix_text(s):
    """返回 (改后文本, 已改列表, 需确认列表)"""
    changed, confirm = [], []
    for p, to in _AUTO:
        def rep(m):
            if m.group(0) != to:
                changed.append(f'{m.group(0)}→{to}')
            return to
        s = p.sub(rep, s)
    seen = set()
    for p, to, unless, why in _CONF:
        for m in p.finditer(s):
            if m.group(0) == to or m.span() in seen:
                continue
            seen.add(m.span())
            ctx = s[max(0, m.start() - 8):m.end() + 8]
            if any(u.lower() in ctx.lower() for u in unless):
                continue
            confirm.append(f'「{ctx}」里的 {m.group(0)} 可能是 {to}（{why}）')
    return s, changed, confirm


def hint_text():
    return '会提到 ' + '、'.join(_D['hint']) + '。'


if __name__ == '__main__':
    src = Path(sys.argv[1])
    raw = src.read_text(encoding='utf-8-sig')
    lines = [r[2] for r in json.loads(raw)] if src.suffix == '.json' else [l for l in raw.splitlines() if l and not l[0].isdigit()]
    for ln in lines:
        _, ch, cf = fix_text(ln)
        for c in ch:
            print('已改', c, '|', ln)
        for c in cf:
            print('需确认', c)
