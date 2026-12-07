#!/usr/bin/env bash
# 终检材料包：每段 6 帧条带（同尺寸）+ 和开头两两对比图（正反两种上下顺序）+ 遮字测试总图
# 用法：bash review_pack.sh <成片.mp4> <输出目录> 开头:0-12 段名:起-止 段名:起-止 ...（秒）
# 第一个段默认当"开头"（基准）。输出：strip_<名>.jpg、pair_<名>_A.jpg（开头在上）、pair_<名>_B.jpg（开头在下）、overview.jpg
set -e
V="$1"; O="$2"; shift 2; mkdir -p "$O"
strip() { # 名 起 止 → 6 帧横条，每帧 480x270
  local n="$1" s="$2" e="$3" d; d=$(python -c "print(($e-$s)/6)")
  ffmpeg -v error -y -ss "$s" -t "$(python -c "print($e-$s)")" -i "$V" -vf "fps=1/$d,scale=480:270,tile=6x1" -frames:v 1 "$O/strip_$n.jpg"
}
base=""
for seg in "$@"; do
  n="${seg%%:*}"; r="${seg#*:}"; s="${r%-*}"; e="${r#*-}"
  strip "$n" "$s" "$e"
  if [ -z "$base" ]; then base="$n"; continue; fi
  ffmpeg -v error -y -i "$O/strip_$base.jpg" -i "$O/strip_$n.jpg" -filter_complex vstack "$O/pair_${n}_A.jpg"
  ffmpeg -v error -y -i "$O/strip_$n.jpg" -i "$O/strip_$base.jpg" -filter_complex vstack "$O/pair_${n}_B.jpg"
done
# 遮字测试：全片每 4 秒一帧，缩成小格。盖住字看，超过一半是"纯色底 + 一张卡"就是 PPT
ffmpeg -v error -y -i "$V" -vf "fps=1/4,scale=320:180,tile=8x8" -frames:v 1 "$O/overview.jpg"
echo "完成：$O"
