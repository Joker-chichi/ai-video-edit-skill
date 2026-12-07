// 渲染测试帧：在 render 目录下运行（否则会去下载 Chrome）
// 用法：[PROPS='{"douyin":true}'] COMP=Main SC=0.4 node stills.cjs <render 目录（Windows 路径）> <输出目录> 秒1 秒2 ...
const path = require('path');
const [root, outDir, ...secs] = process.argv.slice(2);
const nm = (m) => require(path.join(root, 'node_modules', m));
(async () => {
  const { bundle } = nm('@remotion/bundler');
  const { selectComposition, renderStill } = nm('@remotion/renderer');
  const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts') });
  const composition = await selectComposition({ serveUrl, id: process.env.COMP || 'Main', inputProps: process.env.PROPS ? JSON.parse(process.env.PROPS) : {} });
  // 单张失败不中断，重试 2 次；超时放宽到 3 分钟（大口播视频首次下载慢，字体会跟着超时）
  for (const s of secs) {
    for (let k = 0; k < 3; k++) {
      try {
        await renderStill({ serveUrl, composition, inputProps: process.env.PROPS ? JSON.parse(process.env.PROPS) : {}, frame: Math.round(parseFloat(s) * 30), output: path.join(outDir, `st_${s}.jpg`), imageFormat: 'jpeg', jpegQuality: 70, scale: Number(process.env.SC || 0.4), timeoutInMilliseconds: 180000 });
        console.log('ok', s); break;
      } catch (e) { console.error(k < 2 ? 'retry' : 'FAIL', s, e.message.slice(0, 120)); }
    }
  }
  // 打包目录会复制整个 public（几百 MB 到几 GB），渲完删掉，否则临时目录会把磁盘塞满（不清的话可能塞满几百 GB）
  try { require('fs').rmSync(serveUrl, { recursive: true, force: true }); } catch (e) { console.error('清理打包目录失败', e.message); }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
