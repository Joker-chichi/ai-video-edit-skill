#!/usr/bin/env bash
# 分段渲染：用法 [PROPS='{"douyin":true}'] bash render_part.sh <合成ID> <总帧数> <输出名>（在 render 目录下跑）
# 前 500 帧（开头常有多路视频同屏）100 帧一段、并发 2；其余 500 帧一段、并发 4；失败重试 3 次；最后 concat 到 out/<输出名>.mp4
COMP=$1; N=$2; PFX=$3; D=out/chunks/$PFX; mkdir -p $D; : > $D/list.txt
seg(){ a=$1; b=$2; c=$3; f=$D/$a.mp4; for t in 1 2 3; do [ -s $f ] && break; npx remotion render src/index.ts $COMP $f --frames=$a-$b --muted ${PROPS:+--props=$PROPS} --concurrency=$c --timeout=240000 --log=error > $D/$a.log 2>&1 || { rm -f $f; echo "retry $a"; }; done; [ -s $f ] || echo "FAIL $a"; echo "file '$a.mp4'" >> $D/list.txt; echo "done $a"; }
for a in 0 100 200 300 400; do seg $a $((a+99)) 2; done
for ((a=500; a<N; a+=500)); do b=$((a+499)); [ $b -ge $N ] && b=$((N-1)); seg $a $b 4; done
ffmpeg -v error -y -f concat -safe 0 -i $D/list.txt -c copy out/$PFX.mp4 && echo CONCAT_OK
# 每次 npx remotion render 都会在临时目录留下打包和素材缓存（每份约 1 GB），全部渲完后清掉（不清的话，磁盘可能被塞满几百 GB）
T=${TEMP:-${TMPDIR:-/tmp}}; rm -rf "$T"/remotion-webpack-bundle-* "$T"/remotion-v4*-assets* 2>/dev/null; echo TEMP_CLEANED
