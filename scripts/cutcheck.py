"""剪辑表接口检查、句尾保护、成片时间反查（思路参考 jinchenma-ai-video-editing，MIT；按"节奏别急"的参数重写）

用法（render 目录 = 有 src/ 和 public/voice.wav 的那个目录）：
  python cutcheck.py check <render> [--douyin]     # 逐个下刀点查：切在声音上、切断字、句尾字太短、余音没收住、带出来的短声；跳接处单独转写和原文对比
  python cutcheck.py snap  <render> [--douyin]     # 给出每个下刀点的建议位置（句尾保护 + 余音收住 + 落在静音最深处），只打印，不改文件
  python cutcheck.py map   <render> 1:23 2:05.5    # 成片时间 → 第几段、口播秒、附近字幕和原话
第一次 check/snap 会用 faster-whisper 转写整条 voice.wav 并缓存到 render/.cutcheck/words.json。
"""
import argparse
import difflib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from terms import fix_text, hint_text  # noqa: E402  专有名词词典

SR = 16000
HOP = 0.01
MODEL_DIR = os.environ.get('CUTCHECK_MODEL_DIR')  # 不设就用 huggingface 默认缓存
MODEL = os.environ.get('CUTCHECK_MODEL', 'medium')

# 句尾保护（节奏别急：这里只保护，不收紧）
TAIL_KEEP = 0.08        # 声音降到说话阈值以下后，出点至少再留 0.08 秒给轻声字和余音
SETTLE_MAX = 0.60       # 余音最多往后放 0.6 秒
SETTLE_HOLD = 0.10      # 能量回到底噪并持续 0.1 秒才算收住
NEXT_GUARD = 0.06       # 不能贴着下一个字的起音
IN_LEAD = 0.12          # 入点至少在第一个字前 0.12 秒
END_HOLD = 0.50         # 全片最后一句收住后再留 0.5 秒
# 跳接处的停顿（feedback-pacing：句间 0.35–0.5 秒）
PAUSE_MIN, PAUSE_MAX = 0.30, 0.90
# 头尾扫描
SHORT_BLIP = 0.18
LONG_BLIP = (0.35, 0.30)
SEAM_WIN = 1.5


# ---------- 读剪辑表 ----------

USES = re.compile(r"import\s*\{[^}]*\b(o|PIECES|STARTS|TOTAL|gapAt|pieceAt|inGap|at|ORIG)\b[^}]*\}\s*from\s*'\./(core|timeline)'")


def find_pieces_file(render):
    for name in ('timeline.ts', 'core.tsx'):
        p = render / 'src' / name
        if p.exists() and re.search(r"k:\s*'talk'", p.read_text(encoding='utf-8')):
            used = [f.name for f in (render / 'src').glob('*.ts*')
                    if f != p and USES.search(f.read_text(encoding='utf-8', errors='ignore'))]
            if not used:
                sys.exit(f'{name} 里的 PIECES 没有被任何场景引用（模板留下的）：口播是整条连续的，没有下刀点要查')
            return p
    sys.exit('src/timeline.ts 或 src/core.tsx 里没找到 PIECES 剪辑表')


def parse_num(expr, douyin):
    m = re.match(r'\s*DOUYIN\s*\?\s*([\d.]+)\s*:\s*([\d.]+)', expr)
    if m:
        return float(m.group(1) if douyin else m.group(2))
    return float(expr)


def load_pieces(render, douyin=False):
    text = find_pieces_file(render).read_text(encoding='utf-8')
    body = text[text.index('PIECES'):]
    body = body[body.index('['):body.index('];')]
    pieces = []
    for m in re.finditer(r"\{\s*k:\s*'(talk|gap|orig)'\s*,([^}]*)\}", body):
        kind, rest = m.group(1), m.group(2)
        get = lambda key, pat=r'([\d.]+)': (re.search(rf'\b{key}:\s*{pat}', rest) or [None, None])[1]
        if kind == 'gap':
            pieces.append({'k': 'gap', 'd': parse_num(get('d', r'([^,}]+)'), douyin), 'id': get('id', r"'([^']*)'") or ''})
        else:
            pieces.append({'k': kind, 's': float(get('s')), 'e': float(get('e'))})
    t = 0.0
    for p in pieces:
        p['at'] = t
        t += p['d'] if p['k'] == 'gap' else p['e'] - p['s']
    return pieces, t


def boundaries(pieces):
    """列出口播的下刀点。kind: out（出点）/ in（入点）/ jump（两段口播直接接，口播秒不连续）/ end（全片最后）"""
    talks = [i for i, p in enumerate(pieces) if p['k'] == 'talk']
    res = []
    for n, i in enumerate(talks):
        p = pieces[i]
        nxt = pieces[talks[n + 1]] if n + 1 < len(talks) else None
        if nxt is None:
            res.append({'kind': 'end', 'src': p['e'], 'film': p['at'] + p['e'] - p['s'], 'i': i})
            continue
        adjacent = talks[n + 1] == i + 1
        if adjacent and abs(nxt['s'] - p['e']) < 1e-6:
            continue  # 同一条口播连续播，没有下刀
        if adjacent:
            res.append({'kind': 'jump', 'src': p['e'], 'src2': nxt['s'], 'film': nxt['at'], 'i': i})
        else:
            res.append({'kind': 'out', 'src': p['e'], 'film': p['at'] + p['e'] - p['s'], 'i': i,
                        'shared': abs(nxt['s'] - p['e']) < 1e-6})
            if abs(nxt['s'] - p['e']) >= 1e-6:
                res.append({'kind': 'in', 'src': nxt['s'], 'film': nxt['at'], 'i': talks[n + 1]})
    return res


# ---------- 音频 ----------

class Audio:
    def __init__(self, path):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                             capture_output=True, check=True).stdout
        self.x = np.frombuffer(raw, dtype=np.float32)
        self.dur = len(self.x) / SR
        win, hop = int(0.03 * SR), int(HOP * SR)
        n = max(1, (len(self.x) - win) // hop)
        frames = np.lib.stride_tricks.as_strided(self.x, (n, win), (self.x.strides[0] * hop, self.x.strides[0]))
        self.rms = np.sqrt((frames.astype(np.float64) ** 2).mean(axis=1))
        floor, speech = np.percentile(self.rms, 10), np.percentile(self.rms, 95)
        self.quiet_thr = floor + 0.06 * (speech - floor)
        self.voice_thr = floor + 0.15 * (speech - floor)

    def idx(self, t):
        return int(np.clip(round(t / HOP), 0, len(self.rms) - 1))

    def level(self, t):
        return float(self.rms[self.idx(t)])

    def quiet(self, t):
        return self.level(t) < self.quiet_thr

    def settle(self, t, hi):
        """从 t 往后找能量回到底噪并保持 SETTLE_HOLD 的时刻，找不到返回 hi"""
        need = int(SETTLE_HOLD / HOP)
        run = 0
        for k in range(self.idx(t), self.idx(hi) + 1):
            run = run + 1 if self.rms[k] < self.quiet_thr else 0
            if run >= need:
                return (k - need + 1) * HOP
        return hi

    def quietest(self, lo, hi):
        if hi <= lo:
            return lo
        a, b = self.idx(lo), self.idx(hi)
        return (a + int(np.argmin(self.rms[a:b + 1]))) * HOP

    def runs(self, lo, hi):
        """[lo,hi] 内有声音的区间，字中间小于 0.1 秒的起伏合并"""
        a, b = self.idx(lo), self.idx(hi)
        on = self.rms[a:b + 1] > self.voice_thr
        res, k = [], 0
        while k < len(on):
            if on[k]:
                j = k
                while j < len(on) and on[j]:
                    j += 1
                s, e = (a + k) * HOP, (a + j) * HOP
                if res and s - res[-1][1] < 0.1:
                    res[-1] = (res[-1][0], e)
                else:
                    res.append((s, e))
                k = j
            else:
                k += 1
        return res

    def clip(self, a, b):
        return self.x[int(max(0, a) * SR):int(min(self.dur, b) * SR)]


# ---------- 转写 ----------

FW_PROBE = ("from faster_whisper import WhisperModel as W\n"
            "W({m!r}, device={d!r}, compute_type={c!r}, download_root={r!r}, local_files_only=True)")


def faster_whisper_ok(device, compute):
    """在子进程里试加载：部分 Windows 环境下 ctranslate2 加载模型会直接段错误，不能在主进程里试"""
    code = FW_PROBE.format(m=MODEL, d=device, c=compute, r=MODEL_DIR)
    return subprocess.run([sys.executable, '-c', code], capture_output=True).returncode == 0


WHISPER_DIRS = tuple(Path(d) for d in (os.environ.get('WHISPER_DIR'), Path.home() / '.cache' / 'whisper') if d)
WHISPER_ORDER = ('large-v3-turbo', 'large-v3', 'medium', 'small', 'base')  # turbo 在 CPU 上比 medium 快、比 medium 准


def best_openai_model():
    found = {p.stem: p for d in WHISPER_DIRS if d.is_dir() for p in d.glob('*.pt')}
    name = next((m for m in WHISPER_ORDER if m in found), None)
    if name is None:
        sys.exit('没找到 openai-whisper 模型（WHISPER_DIR 或 ~/.cache/whisper）')
    return found[name]


class OpenAIWhisper:
    """faster-whisper 不可用时的退路：openai-whisper，用本机已缓存的最大模型"""
    def __init__(self):
        import torch
        import whisper
        path = best_openai_model()
        self.gpu = torch.cuda.is_available()
        print(f"转写用 openai-whisper {path.stem}（{'显卡' if self.gpu else 'CPU'}）", file=sys.stderr)
        self.m = whisper.load_model(str(path), device='cuda' if self.gpu else 'cpu')

    def transcribe(self, samples, prompt, words):
        r = self.m.transcribe(np.array(samples, dtype=np.float32), language='zh', word_timestamps=words,
                              initial_prompt=prompt, condition_on_previous_text=False, temperature=0, fp16=self.gpu)
        if not words:
            return r['text'].strip()
        return [(w['word'].strip(), round(w['start'], 2), round(w['end'], 2))
                for s in r['segments'] for w in s.get('words', []) if w['word'].strip()]


class FasterWhisper:
    def __init__(self, device, compute):
        from faster_whisper import WhisperModel
        print(f'转写用 faster-whisper {MODEL}（{device}）', file=sys.stderr)
        self.m = WhisperModel(MODEL, device=device, compute_type=compute, download_root=MODEL_DIR, local_files_only=True)

    def transcribe(self, samples, prompt, words):
        segs, _ = self.m.transcribe(samples, language='zh', word_timestamps=words, initial_prompt=prompt,
                                    condition_on_previous_text=False, temperature=0, vad_filter=False)
        segs = list(segs)
        if not words:
            return ''.join(s.text for s in segs).strip()
        return [(w.word.strip(), round(w.start, 2), round(w.end, 2)) for s in segs for w in s.words if w.word.strip()]


def load_model():
    for device, compute in (('cuda', 'float16'), ('cpu', 'int8')):
        if faster_whisper_ok(device, compute):
            return FasterWhisper(device, compute)
    return OpenAIWhisper()


def prompt_text(render):
    p = render / 'src' / 'subs.json'
    head = '以下是普通话的句子，' + hint_text()
    if not p.exists():
        return head
    lines = [r[2] for r in json.loads(p.read_text(encoding='utf-8'))]
    return (head + '，'.join(lines))[:300]


def transcribe(model, samples, prompt, words=True):
    return model.transcribe(samples, prompt, words)


def cached_words(render, audio_path, model_box):
    cache = render / '.cutcheck' / 'words.json'
    # 换了更准的模型也要重转：模型名写进缓存标记
    stamp = f'{audio_path.stat().st_size}-{int(audio_path.stat().st_mtime)}-{best_openai_model().stem}'
    if cache.exists():
        data = json.loads(cache.read_text(encoding='utf-8'))
        if data.get('stamp') == stamp:
            return data['words']
    print('转写整条人声（第一次较慢，之后用缓存）…', file=sys.stderr)
    if 'm' not in model_box:
        model_box['m'] = load_model()
    au = Audio(audio_path)
    words = transcribe(model_box['m'], au.x, prompt_text(render))
    cache.parent.mkdir(exist_ok=True)
    cache.write_text(json.dumps({'stamp': stamp, 'words': words}, ensure_ascii=False), encoding='utf-8')
    return words


# ---------- 检查与建议 ----------

def fmt(t):
    return f'{int(t // 60)}:{t % 60:05.2f}'


def words_near(words, t, span=0.25):
    """转写时间戳误差一两百毫秒，只用来标出是哪个字，不拿来定位"""
    return ''.join(w[0] for w in words if w[2] > t - span and w[1] < t + span) or '?'


def run_at(au, t):
    for r in au.runs(max(0, t - 1.5), min(au.dur, t + 1.5)):
        if r[0] - 0.01 <= t <= r[1] + 0.01:
            return r
    return None


def prev_run_end(au, t):
    rs = [r for r in au.runs(max(0, t - 2), t) if r[1] <= t + 0.01]
    return rs[-1][1] if rs else max(0, t - 2)


def next_run_start(au, t):
    rs = [r for r in au.runs(t, min(au.dur, t + 2)) if r[0] >= t - 0.01]
    return rs[0][0] if rs else min(au.dur, t + 2)


ONSET = 0.15   # 下刀点离一段声音的起点不到 0.15 秒：切进了下一个字的开头
TAIL = 0.35    # 离一段声音的终点不到 0.35 秒：切在句尾余音上


def plan_out(au, words, e, is_end=False):
    """出点：返回 (问题列表, 建议位置)。以声音能量为准"""
    msgs, new = [], e
    r = run_at(au, e) if not au.quiet(e) else None
    if r and e - r[0] < ONSET:
        msgs.append(f'出点切进了下一个字的开头（约「{words_near(words, r[0])}」），应提前到它开口之前')
        lo = prev_run_end(au, r[0] - 0.01)
        new = au.quietest(max(lo, r[0] - 0.4), r[0] - NEXT_GUARD)
    elif r and r[1] - e < TAIL:
        msgs.append(f'出点切在句尾余音上（约「{words_near(words, e)}」），尾音会被截断')
        hi = min(r[1] + SETTLE_MAX, next_run_start(au, r[1] + 0.01) - NEXT_GUARD, au.dur)
        new = max(au.settle(r[1], hi), min(r[1] + TAIL_KEEP, hi))
    elif r:
        msgs.append(f'出点切在一句话中间（约「{words_near(words, e)}」），要人工定位')
    else:
        end = prev_run_end(au, e)
        if e - end < 0.05:
            hi = min(end + SETTLE_MAX, next_run_start(au, e) - NEXT_GUARD, au.dur)
            settled = max(au.settle(end, hi), min(end + TAIL_KEEP, hi))
            if settled > e + 0.02:
                msgs.append(f'出点离句尾只有 {e - end:.2f}s，轻声字和余音可能被吃')
                new = settled
    if is_end and r is None:
        held = min(max(new, prev_run_end(au, e) + END_HOLD), au.dur)
        if held > e + 0.02:
            msgs.append(f'最后一句说完只留了 {e - prev_run_end(au, e):.2f}s，结尾会戛然而止')
            new = held
    msgs += scan_edge(au, max(0, e - SEAM_WIN), e, head=False)
    return msgs, round(new, 2)


def plan_in(au, words, s):
    """入点：返回 (问题列表, 建议位置)"""
    msgs, new = [], s
    r = run_at(au, s) if not au.quiet(s) else None
    if r and s - r[0] < ONSET:
        msgs.append(f'入点切掉了「{words_near(words, r[0])}」的开头')
        lo = prev_run_end(au, r[0] - 0.01)
        new = au.quietest(max(lo, r[0] - 0.4), r[0] - IN_LEAD) if r[0] - IN_LEAD > lo else r[0] - 0.03
    elif r and r[1] - s < TAIL:
        msgs.append(f'入点带进了上一句的尾音（约「{words_near(words, s)}」）')
        nxt = next_run_start(au, r[1] + 0.01)
        new = au.quietest(r[1] + 0.02, max(r[1] + 0.03, nxt - IN_LEAD))
    elif r:
        msgs.append(f'入点切在一句话中间（约「{words_near(words, s)}」），要人工定位')
    msgs += scan_edge(au, s, min(au.dur, s + SEAM_WIN), head=True)
    return msgs, round(new, 2)


def plan_shared(au, words, e):
    """出点和下一段入点是同一个口播秒（中间插了间隔）：两边都要干净"""
    msgs, new = plan_out(au, words, e)
    m2, n2 = plan_in(au, words, new)
    return msgs + [m for m in m2 if m not in msgs], n2


def scan_edge(au, a, b, head):
    runs = au.runs(a, b)
    if len(runs) < 2:
        return []
    if head:
        (s0, e0), s1 = runs[0], runs[1][0]
        gap, dur = s1 - e0, e0 - s0
        where = f'开头有短声 {s0:.2f}-{e0:.2f}，隔 {gap:.2f}s 才接正文'
    else:
        (s0, e0), e1 = runs[-1], runs[-2][1]
        gap, dur = s0 - e1, e0 - s0
        where = f'结尾有短声 {s0:.2f}-{e0:.2f}，前面隔 {gap:.2f}s'
    if (dur < SHORT_BLIP and gap >= 0.12) or (dur < LONG_BLIP[0] and gap >= LONG_BLIP[1]):
        return [where + '（可能是带出来的字或杂音）']
    return []


def text_in(words, a, b):
    return ''.join(w[0] for w in words if w[1] >= a - 0.02 and w[2] <= b + 0.02)


def clean(s):
    return re.sub(r'[\s,.。，?？!！、：:；;“”"\'啊呃嗯哦呢]', '', s).lower()


def seam_diff(want, got):
    # 先按词典统一写法（Cloud/Claude 这类不算多字缺字）
    w, g = clean(fix_text(want)[0]), clean(fix_text(got)[0])
    blocks = [b for b in difflib.SequenceMatcher(None, w, g, autojunk=False).get_matching_blocks() if b.size >= 2]
    extra, miss = [], []
    for x, y in zip(blocks, blocks[1:]):
        wi, gi = w[x.a + x.size:y.a], g[x.b + x.size:y.b]
        if len(gi) > len(wi):
            extra.append(gi)
        elif len(re.sub(r'[a-z0-9]', '', wi)) >= len(re.sub(r'[a-z0-9]', '', gi)) + 2:
            miss.append(wi)
    return extra, miss


def pause_at(au, e, s):
    """跳接后听到的停顿 = 上一段最后一声到出点 + 入点到下一段第一声"""
    return (e - prev_run_end(au, e)) + (next_run_start(au, s) - s)


def check_jump(au, words, b, model, prompt):
    e, s = b['src'], b['src2']
    msgs, sug_e = plan_out(au, words, e)
    m2, sug_s = plan_in(au, words, s)
    msgs += m2
    pause, after = pause_at(au, e, s), pause_at(au, sug_e, sug_s)
    tip = f'，按建议改后约 {after:.2f}s' if abs(after - pause) > 0.02 else ''
    if pause < PAUSE_MIN:
        msgs.append(f'跳接处停顿只有 {pause:.2f}s{tip}，听起来会急（目标 0.35–0.5s）')
    elif pause > PAUSE_MAX:
        msgs.append(f'跳接处停顿 {pause:.2f}s{tip}，偏长')
    if model is not None:
        joined = np.concatenate([au.clip(e - SEAM_WIN, e), au.clip(s, s + SEAM_WIN)])
        got = transcribe(model, joined, prompt, words=False)
        want = text_in(words, e - SEAM_WIN, e) + text_in(words, s, s + SEAM_WIN)
        extra, miss = seam_diff(want, got)
        if extra or miss:
            msgs.append(f'接口单独听：原文「{want}」 听到「{got}」 多{extra} 缺{miss}')
    return msgs, sug_e, sug_s


def report(b, msgs, sug_line):
    head = f"成片 {fmt(b['film']):>8}  {b['label']}"
    print(head + ('  ✓' if not msgs else ''))
    for m in msgs:
        print('    · ' + m)
    if sug_line:
        print('    → ' + sug_line)


def cmd_check(a, snap_only=False):
    render = Path(a.render)
    audio_path = render / 'public' / 'voice.wav'
    pieces, total = load_pieces(render, a.douyin)
    box = {}
    words = cached_words(render, audio_path, box)
    au = Audio(audio_path)
    prompt = prompt_text(render)
    bs = boundaries(pieces)
    n_issue, any_sug = 0, False
    print(f'剪辑表 {len(pieces)} 段，成片 {fmt(total)}，下刀点 {len(bs)} 个\n')
    for b in bs:
        k = b['kind']
        if k == 'jump':
            b['label'] = f"跳接 口播 {b['src']:.2f} → {b['src2']:.2f}"
            if not snap_only and 'm' not in box:
                box['m'] = load_model()
            msgs, se, ss = check_jump(au, words, b, None if snap_only else box['m'], prompt)
            moved = abs(se - b['src']) > 0.02 or abs(ss - b['src2']) > 0.02
            sug = f"建议 e: {b['src']} → {se}，下一段 s: {b['src2']} → {ss}" if moved else ''
        elif k == 'in':
            b['label'] = f"入点 口播 {b['src']:.2f}"
            msgs, s2 = plan_in(au, words, b['src'])
            sug = f"建议 s: {b['src']} → {s2}" if abs(s2 - b['src']) > 0.02 else ''
        else:
            is_end = k == 'end'
            b['label'] = ('全片结尾' if is_end else '出点') + f" 口播 {b['src']:.2f}" + ('（下一段从同一处接）' if b.get('shared') else '')
            if b.get('shared'):
                msgs, s2 = plan_shared(au, words, b['src'])
            else:
                msgs, s2 = plan_out(au, words, b['src'], is_end)
            what = 'e 和下一段 s' if b.get('shared') else 'e'
            sug = f"建议 {what}: {b['src']} → {s2}" if abs(s2 - b['src']) > 0.02 else ''
        n_issue += bool(msgs)
        any_sug = any_sug or bool(sug)
        if snap_only:
            msgs = []
            if not sug:
                continue
        report(b, msgs, sug)
    if snap_only and not any_sug:
        print('所有下刀点都不用挪（切在一句话中间的要人工定位，先跑 check 看）')
    if not snap_only:
        print(f'\n{len(bs)} 个下刀点，{n_issue} 个需要听。这是风险清单，不代替人听；改完剪辑表再跑一遍。')


def parse_time(s):
    parts = [float(x) for x in s.split(':')]
    return sum(v * 60 ** i for i, v in enumerate(reversed(parts)))


def cmd_map(a):
    render = Path(a.render)
    pieces, total = load_pieces(render, a.douyin)
    subs_p = render / 'src' / 'subs.json'
    subs = json.loads(subs_p.read_text(encoding='utf-8')) if subs_p.exists() else []
    cache = render / '.cutcheck' / 'words.json'
    words = json.loads(cache.read_text(encoding='utf-8'))['words'] if cache.exists() else []
    for q in a.times:
        T = parse_time(q)
        if T > total + 0.01:
            print(f"{q} → 超出成片长度 {fmt(total)}" + ('（现在按抖音版算）' if a.douyin else '（抖音版要加 --douyin）'))
            continue
        idx = max(i for i, p in enumerate(pieces) if p['at'] <= T + 1e-6)
        p, local = pieces[idx], T - pieces[idx]['at']
        if p['k'] == 'gap':
            print(f"{q} → 第{idx + 1}段 间隔「{p['id']}」第 {local:.2f}s（共 {p['d']:.2f}s，这里没有口播）")
            continue
        if p['k'] == 'orig':
            print(f"{q} → 第{idx + 1}段 插入原片 第 {p['s'] + local:.2f}s")
            continue
        src = p['s'] + local
        print(f"{q} → 第{idx + 1}段 口播 {src:.2f}s（段 {p['s']}–{p['e']}，成片 {fmt(p['at'])} 起）")
        for s0, e0, txt in subs:
            if s0 - 2 <= src <= e0 + 2:
                print(f"    {'▶' if s0 <= src <= e0 else ' '} {s0:7.2f}–{e0:7.2f}  {txt}")
        near = [f'{w[0]}@{w[1]:.2f}' for w in words if abs(w[1] - src) < 2.5]
        if near:
            print('     原话 ' + ' '.join(near))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='cmd', required=True)
    for name in ('check', 'snap', 'map'):
        p = sp.add_parser(name)
        p.add_argument('render')
        p.add_argument('--douyin', action='store_true', help='剪辑表里 DOUYIN ? a : b 取 a')
        if name == 'map':
            p.add_argument('times', nargs='+')
    a = ap.parse_args()
    if a.cmd == 'map':
        cmd_map(a)
    else:
        cmd_check(a, snap_only=a.cmd == 'snap')


if __name__ == '__main__':
    main()
