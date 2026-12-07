# 技术坑

## 工程
- 每期一个工作区（放数据盘，别放系统盘）。node_modules 很大，可以用 junction 指向一个固定的公共工程（那个工程不能删）。在 Git Bash 里 `mklink` 遇到中文路径会失败，改用 PowerShell：`New-Item -ItemType Junction -Path <新> -Target <旧>`。
- 素材先转码：4K 或 HEVC 原片转成 1080p H.264（`-g 30`），原动画也转成 30fps H.264。
- 机器上没有 tsc，类型错误只能靠渲染发现；改完先抽帧。
- 测试帧必须在 render 目录下跑 `stills.cjs`，否则会去下载 Chrome。
- 用 `--concurrency=8` 本地渲染，约 6700 帧 15 分钟。长渲染放后台跑。

## Remotion
- **真人画面不要用 `<Freeze frame=绝对帧>` 包 OffthreadVideo 来跳时间**：Freeze 的帧会减去外层 Sequence 的起点，场景起点晚于口播时间时就变成负数，人物定住（v1 后半段人全不动）。正确做法：按当前口播片段用 `<Sequence from=片段起点-场景起点>` + `startFrom=口播秒`（见 `template/core.tsx` 的 `AV`）。
- 片段里的视频 `startFrom` 是相对它所在 Sequence 的起点算的：卡片晚出现时要减去出现时刻（`from = 目标秒 - (出现时刻 - 场景起点)`），否则播到别的镜头。
- OffthreadVideo 的 `startFrom` 不能每帧变；视频播过结尾会出绿帧（结尾留 0.3 秒余量）。
- 字体：Google Fonts 连不上，用 @fontsource 或 `public/fonts` + FontFace + delayRender（`Type.tsx` 已处理）。
- 同一个父组件依次切换同类型组件、hooks 数量不同时要加 key，否则报 React #300。

## CSS 3D
- `opacity<1` 或 `filter` 会把 `preserve-3d` 拍平。
- 3D 画面上的 backdrop blur 有镜像 bug，剪点前不加。
- 舞台里的元素会随镜头移动、透视缩放，靠近画面边缘的说明文字容易被推出去 → 放 2D 固定层。

## 音频
- 增强音频比画面晚 25–70ms，用 `align.cjs` 算。
- `silencedetect` 在有底噪的相机原音上常检测不到停顿，用增强音频来找。

## Shell / Windows
- Git Bash 里 `sed` 会吞反斜杠；CRLF 文件（如 .bat）`replace` 匹配不上，用 Edit 工具改。
- Node 脚本里写模板字符串容易引号冲突，批量替换用 `scripts/rep.cjs`（JSON 替换表，每条必须唯一命中）。
- 部分 Windows 版 ffmpeg 的 drawtext 会段错误（缺 fontconfig），拼图不要加文字。
- 字体 delayRender 超时（28 秒）：有视频层时 `--concurrency=8` 可能把字体加载拖超时。加 `--timeout=120000`，或者把并发降到 4。
- 抠像：torchvision 和 torch 版本不匹配时（导入就报 `torchvision::nms does not exist`），onnxruntime 的 DLL 也加载失败。RVM 用 `assets/matte/tv_shim.py` 替身绕过，不用重装。
- 透明 WebM：Remotion 用 `<OffthreadVideo transparent>`；ffmpeg 读 alpha 要在 `-i` 前写 `-c:v libvpx-vp9`。

- **长片渲染卡字体**：合成里几百个 `<Audio>` 会占满浏览器连接，字体请求不返回 → delayRender 超时或用后备字体（日志里出现"字体 20 秒未加载完"就说明字体没上）。出片一律 withAudio=false 只渲画面，声音用 `assets/sfx/tools/mix_audio.py` 离线混。另外大图先缩到 ≤1920 宽。

- **删口播一句**：按人声波形找两段最深的静音下刀；视频用 select 按帧切没问题，**音频不要用 aselect**（按音频块切，会漏进 40ms 下一句的头），用 numpy 逐采样拼接。场景时间保留原片秒，Film 里 toSrc 换算，字幕按中点判断是否剪掉，音效 cue 生成成片秒版本。

## 《Gemini 平替 Claude》踩的坑
- **一帧里同时播很多视频 → 字体加载超时**：开头 8 宫格同时播 8 条视频，500 帧一段、并发 4 时字体 delayRender 超时。这类段落改成 100 帧一段、并发 2（`scripts/render_part.sh` 已内置：前 500 帧 100 帧一段）。
- **渲染慢不是显卡问题**：实测 `--gl=angle` 和默认一样快（150 帧都是 136 秒），显卡占用 10% 左右，瓶颈在 CPU（截图、多路视频解码、x264）。`npx remotion gpu` 在这台机器上打不开 chrome://gpu。可试的提速：非重段落并发开到 6–8、分段加大减少重启、最后用 NVENC 转码（都还没实测）。全片 6 万帧级别按 1 小时 / 1.8 万帧估。
- **出删减版用 inputProps 开关**：`variant.ts` 里 `getInputProps.douyin`，剪辑表、素材、提示都按它分支；渲染 `--props='{"douyin":true}'`，抽帧脚本也要传（`PROPS` 环境变量，`scripts/stills.cjs` 已支持）。Python 侧（成片秒换算、人声拼接、混音）用同名环境变量 `DOUYIN=1` 同步，两边剪辑表必须一致。
- **原片原声响度不一**：插入的成品各自响度差 5 dB 以上。离线混音时每条先 `loudnorm=I=-23` 再放进时间轴，和"人声+BGM"的口播段（约 -22.6）对齐；只有画面没声音的段落（网站录屏）BGM 抬 3 dB。BGM 停掉的窗口 = 所有带原声的插入段。
- **numpy 做滑动平均别用 np.convolve 大核**：6 分钟 48k 音频配 0.3 秒窗会跑十几分钟，改用累加和（cumsum）O(N)。
- **AAC 编码后峰值会冒**：loudnorm TP=-2 + alimiter 0.79 编出来仍有 -0.9 dB，改 limiter 0.74 才到 -2.0。
- **mix.sh 里用了 bc，这台机器没有**：已改成 awk。
- **SRT 时间别心算错**：`00:03:05` 是 185 秒，曾误读成 205 秒，下刀点放错了一次。换算一律用脚本。
- **srt2subs2 的人工断点只生效一层**：后半句仍超宽时，再跑一遍二次断句。
- **荧光笔（Emph）上的字别用深色**：深色字 + 黑色描边阴影会糊，一律白字。
- **`python -I` 找不到 numpy**：脚本开头 `sys.path.append(os.path.join(os.environ['APPDATA'],'Python','Python310','site-packages'))`（别用 expandvars 拼反斜杠，Git Bash 下会被吞）。
- **bash 的 printf 遇到 % 会报错**：往文件追加中文说明用 python 写。
- **删 check 目录里的旧图会被安全检查拦**：每轮抽帧建新目录（s1、s2…），不要 rm。
- **口播里的事实要先在素材里找到**：比如口播说"字幕把 31% 写成 37%"，成品里却找不到。画面不能硬对，先告诉用户，按用户的决定删句（在静音处下刀，查前后音高是否自然衔接，再用换站位遮跳切）。
- **faster-whisper 一加载模型就段错误（exit 139）**：部分环境下 ctranslate2 加载任何模型都崩，CPU 和 CUDA 都一样，try/except 接不住。要在子进程里试加载（cutcheck.py 的做法），失败就用 openai-whisper。新一代 NVIDIA 显卡要装对应 CUDA 版本的 torch（比如 cu128）。openai-whisper 用显卡跑 large-v3-turbo，4 分钟人声约 45 秒（CPU 约 4 分钟），识别结果一样，比 base 准得多。
- **heredoc 里用 python 写含反斜杠 b 的正则会变成退格符**：在 Python 普通字符串里要写成双反斜杠加 b，或者改用 Edit 工具直接写文件；写完用 grep -c 查一下文件里有没有 0x08 字符。

## 临时目录塞满磁盘
- 每次 `npx remotion render` / `bundle` 都会在 %TEMP% 留下 `remotion-webpack-bundle-*`（复制整个 public）和 `remotion-v4*-assets*`（下载的视频），每份约 1 GB，不会自动删。分段渲染一期能攒几百份，把 D 盘 653 GB 塞满，抽帧报 ENOSPC。
- 已在 `render_part.sh` 末尾和 `stills.cjs` 里加了清理；自己另写渲染循环时，结尾也要删这两类目录。
- 文字和标签要放在镜头层外面（2D 固定层），只让画面元素跟镜头动，否则推近时字会被推出画面、压到字幕。
