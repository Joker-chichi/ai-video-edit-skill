# 口播抠像

把口播里的人抠出来，导出带透明通道的 WebM，和 `../person/Person.tsx` 的 `PersonCutout` 配合，做出：
- 字压在人身后（`BehindText`）
- 身后一面卡片墙（`Ambient` 放在人身后）
- 只压暗房间、人保持亮（`BgDim`，强调时刻用）

## 模型
RobustVideoMatting（mobilenetv3）。需要自行从官方仓库 https://github.com/PeterL1n/RobustVideoMatting 下载代码和 `rvm_mobilenetv3.pth`，放进一个目录，用环境变量 `RVM_DIR` 指向它。RVM 是 GPL-3.0，本仓库不附带，只在本地处理自己的素材。
专为视频设计，前后帧连贯，头发边缘不闪。

## 用法
```
python matte.py <口播.mp4> <输出.webm> [--start 秒] [--dur 秒] [--ratio 0.25]
```
- CPU 跑，1080p 约 5 帧/秒（30 秒素材约 3 分钟）。**只抠需要夹层的段落**，用 `--start/--dur` 对齐剪辑表的片段。
- 4K 原片用 `--ratio 0.125`，或者先转成 1080p。
- 输出：原片颜色 + 模型算出的透明度（VP9 alpha WebM）。Remotion 里 `PersonCutout` 会用 `<OffthreadVideo transparent>` 播放。

## 图层顺序
`PersonStage`（原片）→ `BgDim`（压暗房间）→ 身后的元素 → `PersonCutout`（人）→ 身前的元素 → 字幕

## 坑
- 本机 torchvision 0.26 和 torch 2.7.1 不匹配，一导入就崩。`tv_shim.py` 重写了 RVM 需要的那部分 MobileNetV3（参数名和官方一致，严格加载通过），所以不用重装 torchvision。
- onnxruntime 也是坏的，所以不用 ONNX 版本。
- 用 ffmpeg 检查透明通道时，`-c:v libvpx-vp9` 要写在 `-i` 前面，否则读不到 alpha。

## ⚠️ 未解决：人物层颜色和原片对不上（2026-11-26 暂停）
实测发现脸发亮、偏粉。原因：手机口播是 HDR（BT.2020 + HLG）。Remotion 显示原片时做了 HDR→SDR 色调映射，而抠像导出的 WebM 走的是另一条换算，两层颜色不一致（同一块脸：原片 BGR≈72/83/161，抠像层≈92/107/145）。
- 已改：读帧不用 OpenCV，改用 ffmpeg，并按原片色彩标准读写（脚本已更新，但还不够）。
- 待试的方案：先用 Remotion 把口播"烘焙"成 SDR（渲染一个只放原片的 composition，`--color-space=bt709`），原片层和抠像都用烘焙版。
- 在解决之前，**不要在成片里用 PersonCutout**。

## ✅ 口播已转成 SDR 时可以直接用
- 先 `ffprobe` 看 `public/a.mp4`：`color_transfer=bt709` 就是 SDR（转码时已烘焙），抠像层和原片同一块脸的颜色差 ≤1 级，看不出来。还是 HLG / BT.2020 才有上面的偏色问题。
- `matte.py` 已改成有显卡自动用 CUDA：约 11 帧/秒（CPU 约 4 帧/秒），瓶颈变成 VP9 编码。
