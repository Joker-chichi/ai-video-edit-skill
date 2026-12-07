"""口播抠像：RobustVideoMatting（mobilenetv3，CPU 可跑）→ 带透明通道的人物视频（VP9 alpha WebM）

用法：
  python matte.py <输入视频> <输出.webm> [--start 秒] [--dur 秒] [--ratio 0.25]
输出：原片颜色 + 模型算出的透明度。Remotion 里用 <OffthreadVideo transparent src=...> 叠在原片上面，
中间夹元素，就是"字压在人身后 / 身后卡片墙"。
模型和代码放在环境变量 RVM_DIR 指向的目录（RVM 是 GPL-3.0，需自行下载，见 README）。
"""
import argparse
import os
import subprocess
import sys
import time

import json
import numpy as np
import torch

RVM_DIR = os.environ.get("RVM_DIR", "models/rvm")


def load_model():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import tv_shim  # noqa: E402  torchvision 和 torch 版本不匹配时用替身

    tv_shim.install()
    sys.path.insert(0, os.path.join(RVM_DIR, "repo"))
    from model import MattingNetwork  # noqa: E402  (RVM 官方仓库的模型定义)

    model = MattingNetwork("mobilenetv3").eval()
    state = torch.load(os.path.join(RVM_DIR, "rvm_mobilenetv3.pth"), map_location="cpu", weights_only=True)
    model.load_state_dict(state, strict=True)  # 严格加载：替身结构不对会直接报错
    return model


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--dur", type=float, default=0.0, help="0 = 到结尾")
    ap.add_argument("--ratio", type=float, default=0.25, help="下采样比例：1080p 用 0.25，4K 用 0.125")
    ap.add_argument("--raw-edge", action="store_true", help="边缘用原片颜色（旧做法，会带背景色光晕）；默认用模型去色后的前景色")
    a = ap.parse_args()

    torch.set_num_threads(os.cpu_count() or 8)
    model = load_model()
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'  # 有显卡就用显卡（实测 CPU 约 4 帧/秒）
    model = model.to(dev)

    # 读原片的色彩标签（手机 HDR 素材常是 bt2020 + HLG）。读和写都按原片自己的标准转，输出打一样的标签，
    # 这样 Remotion 处理两层的方式完全一致，人这一层和原片颜色才对得上。不要用 OpenCV 读：它按 601 解码，颜色会偏。
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                    "stream=width,height,r_frame_rate,nb_frames,color_space,color_primaries,color_transfer,color_range:format=duration",
                                    "-of", "json", a.src], capture_output=True, text=True, check=True).stdout)
    st = pr["streams"][0]
    w, h = int(st["width"]), int(st["height"])
    num, den = st["r_frame_rate"].split("/")
    fps = float(num) / float(den)
    space = st.get("color_space", "bt709")
    matrix = {"bt2020nc": "bt2020", "bt2020c": "bt2020", "bt709": "bt709", "smpte170m": "bt601", "bt470bg": "bt601"}.get(space, "bt709")
    tags = ["-colorspace", space, "-color_primaries", st.get("color_primaries", "bt709"),
            "-color_trc", st.get("color_transfer", "bt709"), "-color_range", st.get("color_range", "tv")]
    dur = a.dur if a.dur > 0 else float(pr["format"]["duration"]) - a.start
    total = int(round(dur * fps))
    print(f"原片色彩：{space} / {st.get('color_transfer')}，{w}x{h} {fps:.2f}fps，处理 {total} 帧", flush=True)

    rd = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(a.start), "-i", a.src, "-t", str(dur),
                           "-vf", f"scale=in_color_matrix={matrix}:in_range=tv,format=rgb24", "-f", "rawvideo", "-"],
                          stdout=subprocess.PIPE)
    ff = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
         "-vf", f"scale=in_range=pc:out_range=tv:out_color_matrix={matrix},format=yuva420p", *tags,
         # 画质：人这一层直接盖在原片上，压缩损失会全部露出来，所以用高质量档
         "-c:v", "libvpx-vp9", "-crf", "16", "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", "-auto-alt-ref", "0", a.out],
        stdin=subprocess.PIPE,
    )
    rec = [None] * 4
    t0 = time.time()
    n = 0
    size = w * h * 3
    with torch.no_grad():
        while True:
            buf = rd.stdout.read(size)
            if len(buf) < size:
                break
            rgb = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
            x = torch.from_numpy(rgb.copy()).permute(2, 0, 1).unsqueeze(0).float().to(dev) / 255.0
            fgr, pha, *rec = model(x, *rec, downsample_ratio=a.ratio)
            p = pha[0, 0].clamp(0, 1)
            # 去掉几乎透明的噪点（背景里一闪一闪的鬼影），再把剩下的拉回 0–1
            p = ((p - 0.03) / 0.97).clamp(0, 1)
            if a.raw_edge:
                out = rgb
            else:
                # 边缘去色：半透明的边上原片颜色混着背景（粉窗帘、暖墙），压到暗底上会发亮一圈。
                # 内部（透明度 > 0.97）用原片颜色保证和原片层一模一样；越靠边越换成模型算出的干净前景色。
                wgt = ((p - 0.55) / 0.42).clamp(0, 1)
                wgt = wgt * wgt * (3 - 2 * wgt)
                col = x[0] * wgt + fgr[0].clamp(0, 1) * (1 - wgt)
                out = (col.permute(1, 2, 0) * 255).round().byte().cpu().numpy()
            alpha = (p.cpu().numpy() * 255).astype(np.uint8)
            ff.stdin.write(np.dstack([out, alpha]).tobytes())
            n += 1
            if n % 60 == 0:
                el = time.time() - t0
                print(f"{n}/{total} 帧  {n / el:.1f} 帧/秒", flush=True)
    rd.wait()
    ff.stdin.close()
    ff.wait()
    print(f"完成：{n} 帧，用时 {time.time() - t0:.0f} 秒 → {a.out}")


if __name__ == "__main__":
    main()
