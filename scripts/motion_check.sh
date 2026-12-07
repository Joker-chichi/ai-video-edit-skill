#!/usr/bin/env bash
# 查人物画面有没有定住：裁出人物区域，逐半秒算变化量，连续 ≥2 秒几乎不变就报出来
# 用法：bash motion_check.sh <视频> [裁切 w:h:x:y，默认整幅人物右侧 360:360:1080:150]
# 画中画小窗在左下时用 400:300:56:630。静态截图区域也会被报，要人工看是不是人物。
F="$1"; C="${2:-360:360:1080:150}"
ffmpeg -v error -i "$F" -vf "crop=$C,scale=48:48,format=gray,fps=2" -f rawvideo - | node -e "
const ch=[];process.stdin.on('data',d=>ch.push(d));process.stdin.on('end',()=>{const b=Buffer.concat(ch),n=48*48,k=b.length/n;let run=0,out=[];
for(let i=1;i<k;i++){let s=0;for(let j=0;j<n;j++)s+=Math.abs(b[i*n+j]-b[(i-1)*n+j]);s/=n;if(s<1.0)run++;else{if(run>=4)out.push(((i-run)/2).toFixed(1)+'-'+(i/2).toFixed(1)+'s');run=0;}}
console.log('几乎不动的段：',out.join(' ')||'无');});"
