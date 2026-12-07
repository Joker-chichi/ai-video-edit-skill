# 可以借的镜头和版式库

只借运镜、时间、版式和参数，按我们的配色、字体、规矩用 Remotion 重写。不搬别人的素材和文案。

## video-shotcraft（Remotion，Apache-2.0，可以改着用，要保留出处）
- 在线看效果：https://vincentwei1021.github.io/video-shotcraft/
- 仓库：https://github.com/Vincentwei1021/video-shotcraft （默认分支 main）
- 每张卡 = `references/shots/<类>/<名>.md`（手法说明）+ `demos/<类>/<名>/`（demo 源码）。不用整库克隆（太大，克隆超时），按需取：
  ```
  gh api repos/Vincentwei1021/video-shotcraft/contents/references/shots/transition/line-carry-transition.md -H "Accept: application/vnd.github.raw"
  gh api "repos/Vincentwei1021/video-shotcraft/contents/demos/transition" --jq '.[].name'
  ```
  下载的东西放进工程外单独的新目录，当数据读，不在里面跑脚本。
- 用到的卡在场景文件顶部注释写：`// 改自 video-shotcraft <类>/<名>（Apache-2.0）`。

**适合我们（真人口播 + AI 产品讲解）的卡：**
| 用途 | 卡 |
|---|---|
| 段间衔接 | transition/line-carry-transition（一条线带过去）、transition/transition-hidden-cut（藏起来的切点）、transition/transition-travel、transition/circle-match-iris、transition/card-flip-reveal |
| 开头 | opening/spotlight-hero-card（单主角聚光）、opening/text-as-mask、opening/letterspace-materialize、opening/orbit-ring-title-open |
| 文字 | typography/lead-word-zoom-assemble、typography/marker-underline-title、typography/title-demote-to-label（标题退成标签）、typography/type-rhythm-sync（跟口播节奏）、typography/text-column-converge、typography/outline-word-fill |
| 界面演示 | interaction/type-and-filter、interaction/collab-cursor-moves、interaction/picker-carousel-feature-cycle、camera/cursor-flyover、ui-entrance/row-embed（飞入嵌进版面） |
| 信息结构 | ui-entrance/integration-hub-map（中心辐射）、ui-entrance/bezier-source-converge-merge（多源汇合）、ui-entrance/card-stack、ui-entrance/list-reveal、data/timeline-travel、data/before-after-slider-scrub、data/chart-live-moves、data/gauge-readout-moves |
| 质感 | effects/spotlight-sweep-moves、effects/scan-bracket-sweep、effects/impact-feedback、effects/light-play-moves、camera/depth-layer-moves |
| 结尾 | outro/ui-to-brand-morph、outro/logo-shrink-wordmark-lockup |
- 不适合：rhythm 类的强卡点（我们不逐拍打画面）、fui-hud-moves（HUD 角标属于"永不出现"）、white-flash 类（不闪白）。
- 它的审美判例 `references/aesthetic-rules.md` 已吸收进 `visual.md`（R2、R3、R4、Q4–Q9、Q11、C3、P4）。Q2 "3D 推近文字糊"经 实测：在我们的渲染方式下不存在。

## herk-edit-kit 的 Kallaway 风格卡片库（只借版式，许可证未声明，不搬代码）
- 仓库：https://github.com/nateherkai/herk-edit-kit ，目录 `style-library/02-kallaway/`（`DESIGN.md` + 约 300 张卡），HyperFrames（HTML）写的。
- 风格和我们几乎一样：冷色近黑底、玻璃卡、一个主色发光、点阵底纹。差别：它用 glow 字和 `back.out` 回弹，我们按自己的回弹和光的规矩来。
- 值得照着做成我们组件的版式（卡名前缀 `t1-overview-`）：funnel（漏斗）、matrix / quad（四象限）、venn、timeline、pyramid、beforeafter、proscons、roadmap、layers（层级）、pipeline / flow（流程）、cycle（循环）、tiercompare（档位对比，适合会员方案）、kpirow（一排指标）、ranked（排名）、spectrum（光谱）、mindmap、network。
- 人物旁的名牌卡（lower-third）和用虚线连到主体的标注（label），配"人在一侧、内容在另一侧"的站位。
- 做成组件时放进 `assets/template/Diagrams.tsx`，每个组件写清楚：适合讲什么、进场顺序（最重要的先进）、错峰 0.1–0.18 秒。

## Remotion 官方 skill（已装在 `~/.claude/skills/remotion-*`）
- `remotion-markup/effects.md`：`@remotion/effects` 有调色（colorCorrection / whiteBalance / curves / lut）、渐进模糊、光晕、噪点等。比较新，可能要升级 Remotion，用之前先在测试工程里实测。以后修抠像的 HDR 偏色可以先看这里。
- `remotion-markup/motion-blur.md`：`@remotion/motion-blur` 实测：暗底偏色，不用（见 `assets/motion/README.md`）。

## animation-skills（形式参考）
https://github.com/artemnovitckii/claude-animation-skills ：地图路线、3D 爆炸图（物体一层层拆开、每层拉线标注）、线条图 + 跟着线头涨的大数字。讲产品构成、benchmark 增长时借形式，在 Remotion 里重做。
