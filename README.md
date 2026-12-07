# ai-video-edit：用 AI 剪真人口播视频的 skill

让 AI Agent（Claude Code、Gemini CLI、Codex 等支持 skill 的工具）像剪辑师一样剪口播：

1. **粗剪**：去口误、重说、卡顿，控制气口，生成字级校对过的字幕；
2. **动效**：用 [Remotion](https://www.remotion.dev/) 写 3D 代码动画——剪辑表、人物站位、30 个信息版式、文字系统、光标演示；
3. **声音**：按画面事件铺音效、BGM 循环衔接、统一响度；
4. **出片和自查**：分段渲染、接缝检查、独立终检。

你不需要会写代码，只需要像导演一样提要求、审半成品。配套教程见【教程链接】。

> 仓库里的配色、字体、动效参数是一套"冷色口播"的**示例风格**。建议先跑通一条，再按 `SKILL.md` 里"改成你自己的风格"一节换成你的样子。

---

## 目录结构

```
ai-video-edit-skill/
├── SKILL.md              # 总流程：粗剪之后的动画、声音、出片、自查
├── rough-cut/SKILL.md    # 粗剪全流程和七个翻车点
├── references/           # 规则文档：视觉、文字、音频字幕、终检、对比类、可借的开源库、技术坑
├── assets/
│   ├── template/         # 工程模板：剪辑表、3D 舞台、人物、字幕、水印背景
│   ├── motion/           # 动效基础件：缓动、进出场、错峰、拖影、颗粒、光标
│   ├── info/             # 30 个信息版式组件
│   ├── type/             # 文字系统（字体分工、进场方式）
│   ├── person/           # 人物站位
│   ├── matte/            # 口播抠像（需自行下载 RVM 模型）
│   ├── num/ props/ layers/ evidence/   # 数字、道具因果、画面密度、证据组
│   ├── sfx/              # 音效编排、混音、自建音效库的工具（不含音频）
│   └── terms/            # AI 专有名词词典（字幕纠错用）
└── scripts/              # 接缝检查、人声拼接、抽帧拼图、分段渲染、混音、终检材料包
```

---

## 安装

1. 把整个文件夹复制到你的 Agent 的 skill 目录，例如 Claude Code：
   ```
   ~/.claude/skills/ai-video-edit/
   ```
   粗剪部分也可以单独装：把 `rough-cut/` 复制成一个独立 skill（适合交给能直接听音频的模型做粗剪）。
2. 装好依赖：
   | 工具 | 用途 |
   |---|---|
   | Node.js 18+ | Remotion 渲染 |
   | FFmpeg | 音视频处理 |
   | Python 3.10+，`numpy`、`openai-whisper`（可选 `faster-whisper`） | 转写、接缝检查、混音 |
   | NVIDIA 显卡（可选） | Whisper 加速，没有也能跑 |
3. 对 Agent 说第一句话，比如：
   ```
   用 ai-video-edit skill 帮我剪这条口播：<视频路径>，逐字稿在 <文稿路径>。先粗剪，出纯音频预览给我听。
   ```

---

## 需要你自己准备的东西

### 字体
| 角色 | 字体 | 怎么获取 |
|---|---|---|
| 正文、字幕 | 思源黑体 Noto Sans SC | 已通过 `@fontsource/noto-sans-sc` 自动安装 |
| 代码 | JetBrains Mono | 已通过 `@fontsource/jetbrains-mono` 自动安装 |
| 手写点缀 | 站酷快乐体 | 已附带（SIL OFL 1.1） |
| 标题、数字 | 阿里妈妈数黑体 | 从阿里妈妈官方渠道免费下载（搜"阿里妈妈数黑体"），文件放到工程 `public/fonts/AlimamaShuHeiTi-Bold.woff2` |
| 书法点缀（可选） | 阿里妈妈东方大楷 | 同上，放到 `public/fonts/AlimamaDongFangDaKai-Regular.woff2` |

阿里妈妈字体可以免费商用，但许可不允许转授权，所以本仓库不附带，请从官方渠道下载。也可以在 `assets/type/Type.tsx` 里换成你喜欢的字体。

### 音效库
本仓库不附带音频文件（部分音效站的许可不允许再分发）。推荐：
- [Mixkit](https://mixkit.co/free-sound-effects/)（免费，可商用，不可再分发）
- [Kenney](https://kenney.nl/assets?q=audio)（CC0）

下载后用 `assets/sfx/tools/build_lib.py` 整理成音效库（分类、裁静音、统一响度），再用环境变量 `SFX_LIB` 指向它。详见 `assets/sfx/README.md`。`assets/sfx/sfxIndex.json` 是一份示例索引，换成你自己的库后用 `make_index.py` 重新生成。

### BGM
准备一首"开头曲"和一首可循环的"续"，铺法见 `references/audio-subs.md`。BGM 风格建议自己挑，避免大家做出来都一样。

### 抠像模型（可选）
`assets/matte/` 用 [RobustVideoMatting](https://github.com/PeterL1n/RobustVideoMatting)（GPL-3.0）。需要自行下载代码和 `rvm_mobilenetv3.pth`，用环境变量 `RVM_DIR` 指向。本仓库不附带。

---

## 环境变量

| 变量 | 作用 | 默认 |
|---|---|---|
| `SFX_LIB` | 音效库目录 | 工程里的 `public/sfx` |
| `WHISPER_DIR` | openai-whisper 模型目录 | `~/.cache/whisper` |
| `CUTCHECK_MODEL_DIR` | faster-whisper 模型目录 | huggingface 默认缓存 |
| `CUTCHECK_MODEL` | faster-whisper 模型名 | `medium` |
| `RVM_DIR` | RVM 代码和权重目录 | `models/rvm` |

---

## 致谢

本仓库的代码是自己写的，下面这些项目提供了思路、规则或参数，按各自的协议注明：

| 项目 | 借了什么 | 协议 |
|---|---|---|
| [jinchenma-ai-video-editing](https://github.com/jinchenma94/jinchenma-ai-video-editing) | `cutcheck.py` 的接缝检查思路 | MIT |
| chengfeng-videocut-skills | 专有名词词典"只改字不改时间"的思路 | Apache-2.0 |
| [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | 镜头手法参考（`references/borrow.md`） | Apache-2.0 |
| [herk-edit-kit](https://github.com/nateherkai/herk-edit-kit)、[video-use](https://github.com/browser-use/video-use) | 粗剪规则参考 | 见原仓库 |
| ai-jian-koubo | 中文口误识别规则 | 见原仓库 |
| motionmaxxing | 专业动效逐帧测量的参数 | 见原仓库 |
| Kallaway 卡片版式库 | 信息版式的排法（只借排法，代码重写） | — |

## 协议

本仓库自己的代码和文档采用 [MIT](LICENSE) 协议。附带的站酷快乐体遵循 SIL OFL 1.1（见 `assets/type/fonts/`）。
