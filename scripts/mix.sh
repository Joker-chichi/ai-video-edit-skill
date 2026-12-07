#!/usr/bin/env bash
# 混 BGM + 统一响度
# 用法：bash mix.sh <Remotion 出的带人声音效视频> <拼好的 BGM.wav> <输出.mp4> [BGM 停掉的起点秒 时长秒]
#   停掉那段（例如插入原片、让原片音乐出来）前后各淡出 0.5s / 淡入 0.8s
# 规则：先量人声（含音效）和 BGM 的整体响度，把 BGM 自动放到比人声低 DIFF dB
#       （默认 5.4，实测比较舒服的配比）；人声说话时 sidechain 再让一点（ratio 2）；最后 -14 LUFS / TP -1.5
#   以前固定 BGM -4dB：人声录得响时（-18.7 LUFS）BGM 被压到比人声低约 9 dB，显得干
# 环境变量：DIFF=人声比 BGM 高多少 dB（默认 5.4）；GAIN=成片整体再补多少 dB；DRY=1 只量不混
# 注意：含大段原片音乐时 loudnorm 单遍会偏差 1–2 dB，跑完用 ebur128 查，必要时调 GAIN
set -e
RAW="$1"; BGM="$2"; OUT="$3"; MS="${4:-}"; ML="${5:-}"; GAIN="${GAIN:-0}"; DIFF="${DIFF:-5.4}"

lufs() { ffmpeg -nostats -i "$1" -map 0:a:0 -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}'; }
VI=$(lufs "$RAW"); BI=$(lufs "$BGM")
if [ -z "$VI" ] || [ -z "$BI" ]; then echo "响度没量出来：人声=$VI BGM=$BI"; exit 1; fi
BG_DB=$(awk "BEGIN{printf \"%.2f\", ($VI - $DIFF) - $BI}")
echo "人声 $VI LUFS，BGM $BI LUFS → BGM 增益 ${BG_DB} dB（BGM 比人声低 $DIFF dB）"
[ -n "${DRY:-}" ] && exit 0

if [ -n "$MS" ]; then
  BG="[1:a]aresample=48000,asplit[b1][b2];[b1]atrim=0:$MS,asetpts=PTS-STARTPTS,afade=t=out:st=$(awk "BEGIN{print $MS-0.5}"):d=0.5[ba];anullsrc=r=48000:cl=stereo,atrim=0:$ML[bs];[b2]atrim=start=$MS,asetpts=PTS-STARTPTS,afade=t=in:d=0.8[bb];[ba][bs][bb]concat=n=3:v=0:a=1,volume=${BG_DB}dB[bg]"
else
  BG="[1:a]aresample=48000,volume=${BG_DB}dB[bg]"
fi
ffmpeg -v error -stats -y -i "$RAW" -i "$BGM" -filter_complex "$BG;[0:a]aresample=48000,asplit[m][key];[bg][key]sidechaincompress=threshold=0.05:ratio=2:attack=30:release=450[bgd];[m][bgd]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,volume=${GAIN}dB,alimiter=limit=0.84:level=false[out]" -map 0:v -map "[out]" -c:v copy -c:a aac -b:a 256k -ar 48000 "$OUT"
ffmpeg -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):"
