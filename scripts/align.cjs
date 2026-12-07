// 算两条音频的时间偏差（例：增强人声 vs 相机原片音轨）
// 先转成 16k 单声道 wav：ffmpeg -i 原片.mp4 -map 0:a -ac 1 -ar 16000 a.wav；ffmpeg -i 增强.mp3 -ac 1 -ar 16000 b.wav
// 用法：node align.cjs a.wav b.wav   → 输出 "b = a + N ms"，N>0 说明 b 晚，裁掉 b 开头 N ms（ffmpeg -ss N/1000）
const fs = require('fs');
const [fa, fb] = process.argv.slice(2);
const rd = (f) => { const b = fs.readFileSync(f); const d = b.indexOf('data') + 8; const n = (b.length - d) >> 1; const a = new Float64Array(n); for (let i = 0; i < n; i++) a[i] = b.readInt16LE(d + 2 * i); return a; };
const env = (x, h = 80) => { const n = Math.floor(x.length / h), e = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < h; j++) s += Math.abs(x[i * h + j]); e[i] = s / h; } const m = e.reduce((p, c) => p + c, 0) / n; return e.map((v) => v - m); };
const a = env(rd(fa)), b = env(rd(fb)); // 5ms 一格
const L = Math.min(a.length, b.length);
for (const s0 of [200, Math.floor(L * 0.4), Math.floor(L * 0.75)]) {
  let best = -1e30, bk = 0;
  for (let k = -100; k <= 100; k++) { let s = 0; for (let i = s0; i < Math.min(s0 + 3000, L); i++) { const j = i + k; if (j >= 0 && j < b.length) s += a[i] * b[j]; } if (s > best) { best = s; bk = k; } }
  console.log(`在 ${(s0 * 0.005).toFixed(1)}s：b = a + ${bk * 5} ms`);
}
