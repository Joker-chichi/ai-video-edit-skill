---
name: ai-video-edit
description: 用 AI 剪真人口播视频的全流程：粗剪（去口误、控气口、字级字幕）→ 用 Remotion 做 3D 代码动画（剪辑表、人物站位、信息版式、文字系统）→ 音效、BGM、字幕、混音 → 分段出片和自查。用户说"剪口播 / 做视频 / 出片 / 加动画"或给出口播素材时使用。
---

# AI 剪口播视频

真人出镜口播 + 代码动画（Remotion）。粗剪规范在 `rough-cut/SKILL.md`，这份文件管粗剪之后的全部流程。

`references/visual.md` 和各组件里的配色、字体、参数是一套"冷色口播"的**示例风格**。拿去用时，先按第 8 节换成你自己的风格。

## 工作方式（最重要）
- **按最高质量自己拍板，别多问**。细节（措辞、布局、音效、时间点）自己定、直接改；交付时写"改了什么"，不写一串问题。真正卡住才问（缺用户才能给的素材、要下载东西、方向上的取舍），一次只问一个。
- 大方向的改动先讲思路；**做完一段给看一段**，开头定标准，后面每段都和开头比"水准一样吗"。
- 给用户看组件和版式时，出关键帧拼图，不渲染样品视频。
- 缺素材直接列清单要，不凑合；官方品牌图标只用原件、不改色。
- 明显错误（错字、识别错、事实错）直接改；用户自己写的稿子只改列出来的地方。
- 每个版本单独命名（`_成片v1/v2…`），**绝不覆盖**已交付的文件。
- 工程放数据盘，别放系统盘：一条 10 分钟 4K 口播的原片、音频、缓存加起来 30–50 GB。

## 每期流程
1. **粗剪**：按 `rough-cut/SKILL.md` 出 `edited_video.mp4`、字级字幕 `edited_words.json`、`cut_plan.json`。已经有粗剪好的视频，就从第 2 步开始。
2. **看素材**：ffprobe 看时长和分辨率；抽一帧量人物位置（人脸横向位置 → `FACE_X`）。列一张"口播每句 → 用什么画面"的对照表，同时写三样：
   - **开头 3 秒**："前 3 秒，观众有理由看到最后吗？"写 3 种开头（先给问题 / 先给结果 / 先让人认出自己），各渲染前 3 秒比较后再定；
   - **悬念账本**：主问题第几秒抛出、第几秒推进、第几秒解答；
   - **手法表**：每段的主手法，同一手法全片只当一次主角。
   缺什么素材，列清单问用户。
3. **建工作区** `<工作目录>/<期名>/render`：
   - 复制 `assets/template/`（core、tokens、Diagrams、Words、package.json），在 `tokens.tsx` 里把 `WATERMARK` 改成你的账号名；
   - `assets/type/Type.tsx` → `src/`，字体放 `public/fonts/`（下载方法见 README）；
   - `assets/num/Num.tsx`、`assets/person/Person.tsx`（改人脸位置）、`assets/props/Props.tsx`、`assets/layers/Layers.tsx`、`assets/evidence/Evidence.tsx`、`assets/motion/` 的 `Motion.tsx` 和 `UiCursor.tsx` → `src/`；
   - `assets/info/*.tsx` → `src/info/`（30 个信息版式组件，用法见其 README）；
   - `assets/motion/grain/` → `public/grain/`；
   - 音效：把你的音效库复制到 `public/sfx/`（不能用 junction），`assets/sfx/` 的 `Sfx.tsx`、`sfxPlan.mjs`、`sfxIndex.json` → `src/`；
   - node_modules 可以用 junction 指向一个公共工程（见 tech-pitfalls）。
4. **对齐和转码**：`scripts/align.cjs` 算增强人声和原片的偏差并裁掉；录像转 1080p H.264；引用的视频转 30fps。需要"字压在人身后"的段落，用 `assets/matte/matte.py` 抠像，只抠那几段。
5. **写剪辑表**（`core.tsx` 的 `PIECES`）：`talk` = 口播片段、`orig` = 插入的原片、`gap` = 分析后插入的展示间隔（2–3 秒）。只在静音处切。所有动画时间用口播秒写，经 `o()` 换算成成片秒。
   - 写完或改完跑 `python scripts/cutcheck.py snap <render>` 拿建议下刀点，再跑 `check` 出风险清单（切在声音上、切断字、带出来的短声、跳接停顿不足 0.3 秒）。
   - 用户说"0:38 这句太急"时，用 `python scripts/cutcheck.py map <render> 0:38` 查到第几段、口播秒和附近原话。
   - 人声轨用 `python scripts/voice_film.py <render>` 按剪辑表直接拼（接缝 30ms 淡变）。
6. **定每段的画面和人物站位**，再写场景。对照 `references/visual.md` 和 `references/typography.md`。**每个段间接缝先在对照表里填一行交接表**（带过去的东西、上一段最后一帧、下一段第一帧、切在哪个字），再写代码。可以借的镜头和版式见 `references/borrow.md`。
7. **抽帧检查**：`scripts/stills.cjs` 渲染关键秒，`scripts/sheet.sh` 拼成检查图，逐张看：有没有被推出画面的字、遮挡、错位、片段对错。修完再抽。
8. **字幕**：按 `references/audio-subs.md` 断句（只在词边界断）；`scripts/srt2subs2.cjs` 按专有名词词典自动改字，"需确认"的逐条看。
9. **音效**：在 `src/sfxCues.json` 按事件写 cue（at = 动作那一刻，tier 分主次），合成里放 `<SfxTrack>`；交付前跑 `sfx_timeline.py` 出检查图，提醒清零。详见 `assets/sfx/README.md`。
10. **出片**：画面用 `scripts/render_part.sh` 分段渲染（放后台，失败重试，concat）；声音用 `assets/sfx/tools/mix_audio.py` 离线混人声 + 音效；合成后 `scripts/mix.sh` 混 BGM 并统一到 -14 LUFS。日志里出现"字体未加载完"的段要重渲。
11. **自查**：`cutcheck.py check` 的清单逐条听过（它只报风险，不代替人听）；ebur128 测响度；`scripts/motion_check.sh` 查人物有没有定住；抽转场帧；按 `references/final-review.md` 做独立终检（`scripts/review_pack.sh` 出材料，干净上下文的子代理两两对比 + 遮字测试 + 手机尺寸看）。如实写明哪些查过、哪些没完整看过。

## 交付前自查清单
- [ ] 开头 3 秒给结论：第 0 帧就是成品或效果 + 大字结论（亮、满屏、不压暗）；口播先给结果再提问；钩子具体（数字、反差），不说教、不像推销
- [ ] 每 4–5 秒一次实打实的变化；镜头一直在动；段间飞过去，不硬切；每个接缝有交接表、有带过去的东西，在动作中切
- [ ] 动效：进场靠运动不靠淡入；出场加速；错峰不均匀；没有匀速直线运动；回弹只给因果落点；停住时有一样活的东西
- [ ] 质感：光跟着事件走；扫光每个镜头最多一次且裁进圆角；颗粒 + 暗角在；截图推近没超过 `maxPush`
- [ ] 界面演示：放大一个片段、只有一个对象需要被读；没有浏览器边框；光标用 UiCursor、先停再按、被点的东西同帧压扁
- [ ] "永不出现"清单（visual.md 末节）逐条过；遮字测试不像 PPT；同一手法只当一次主角
- [ ] 独立终检做过：每段和开头两两对比，输给开头的段已补
- [ ] 画面密度：主角 1 个 + 配角 2–4 个 + 环境层；同一段里元素只加不减，换段时一起清场
- [ ] 元素之间有因果互动；同一时刻只有一个主动作
- [ ] 文字：按角色用字体；默认不加框；强调统一用荧光笔；强动作全片 ≤2 次；字出场后保留轻微漂浮
- [ ] 说明、代码签放 2D 固定层，没有被镜头推出画面
- [ ] 人物没放大；口播两侧有元素；站位多变、不连续重复；小窗只在左下；人物没有定住
- [ ] 字幕没有劈开词；专有名词正确；字和口播同步；手机尺寸下不挡嘴
- [ ] `cutcheck.py check` 跑过，报出的下刀点都听过；跳接停顿 ≥0.3 秒
- [ ] 节奏不急：一句一个主画面，主动作后定住 1–1.5 秒；音效每分钟 ≤25 个、主动作每 6–8 秒一个
- [ ] 音效不盖人声；BGM 按铺法；-14 LUFS / 真峰值 -1.5 dB
- [ ] 截图里的用户名、头像、项目名已打码
- [ ] 文件单独命名，没覆盖旧版本
- [ ] 对比类：成品先完整播完再分析（见 `references/compare.md`）
- [ ] 口播里点到的细节都在素材里找到了原样；找不到的先告诉用户

## 把它改成你自己的风格
1. `assets/template/tokens.tsx`：配色、水印文字 `WATERMARK`。
2. `assets/type/`：换字体，改 `TYPE_CONFIG`。
3. `assets/person/Person.tsx`：按你的机位改人脸位置 `faceX / faceY`。
4. `references/visual.md`：删掉不适合你的规则，加上你自己的。**每条规则后面写一句来由。**
5. 每次用户提修改意见，判断是不是"以后都适用"；是的话写回对应的规则文件，下一期就不用再说。

## 参考文件
- `rough-cut/SKILL.md`：粗剪全流程和七个翻车点
- `references/editing.md`：粗剪分工、给另一个模型的提示词、中文口误判断规则、剪辑偏好（自我学习）
- `references/visual.md`：颜色、水印、3D、节奏、灵动、互动、形状、人物站位、开头、素材、动效参数、段间衔接、画面质感、界面演示与光标、构图、永不出现
- `references/typography.md`：字体分工、进场方式、排版规矩（组件在 `assets/type/Type.tsx`）
- `references/audio-subs.md`：人声对齐、音效、BGM 铺法、响度、字幕断句与常见识别错误
- `references/final-review.md`：独立终检、两两对比、遮字测试、手机尺寸看
- `references/compare.md`：对比 / 评测类视频的规矩和结构件
- `references/borrow.md`：可以借的开源镜头库和版式库
- `references/tech-pitfalls.md`：Remotion / CSS 3D / Windows 的坑和解法
- `scripts/cutcheck.py`：剪辑表接缝检查 / 建议下刀点 / 成片时间反查（思路参考 jinchenma-ai-video-editing，MIT）
- `assets/info/`：30 个信息版式组件（跟口播逐项出现 + 焦点 + 连线粒子），全幅 / 半幅两种尺寸
- `assets/motion/`：动效基础件（缓动、进出场、错峰、拖影、颗粒暗角、事件光、扫光、点击压扁、光标）
- `assets/person/`：人物站位（全景 / 人在一侧 / 左窗 / 左下圆头像，挂绳吊牌，强调态）
- `assets/matte/`：口播抠像（RVM），配合 `PersonCutout / BgDim / BehindText` 做字压在人身后
- `assets/evidence/`：证据组（原文截图划重点 + 浮字点评、时间轴证据链）
- `assets/layers/`：画面密度层（环境碎片、状态胶囊、斜贴标签、小列表、累积清场）
- `assets/props/`：道具因果（剪工牌、待办清空、开关、翻牌、问题气泡）
- `assets/num/`：数字组件（滚动计数、仪表盘、柱状对比、圆环、阶梯递增、格子填充）
- `assets/sfx/`：音效编排、混音、检查图和自建音效库的工具（不含音频文件）
- `assets/terms/terms.json` + `scripts/terms.py`：AI 专有名词词典（字幕、cutcheck 共用）
- `assets/template/`：剪辑表 + 舞台 + 人物 + 字幕（core.tsx）、水印背景（tokens.tsx）、代码示意小动画（Diagrams.tsx）、强动作示例（Words.tsx）
