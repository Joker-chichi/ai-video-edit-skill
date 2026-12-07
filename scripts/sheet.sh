#!/usr/bin/env bash
# 把多张抽帧拼成两列的检查图
# 用法：bash sheet.sh <输出.jpg> <图1> <图2> ...
OUT="$1"; shift; n=$#
ffmpeg -v error -y $(for f in "$@"; do echo -i "$f"; done) -filter_complex "$(i=0; for f in "$@"; do printf "[$i:v]scale=768:432[v$i];"; i=$((i+1)); done)$(i=0; for f in "$@"; do printf "[v$i]"; i=$((i+1)); done)xstack=inputs=$n:layout=$(for k in $(seq 0 $((n-1))); do printf "%s_%s|" $(( (k%2)*768 )) $(( (k/2)*432 )); done | sed 's/|$//')" "$OUT"
