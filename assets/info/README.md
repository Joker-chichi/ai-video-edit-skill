# 信息版式组件（assets/info）

排法借 Kallaway 风格卡片库（只借排法，代码自己写）；动效参数全部来自 `../motion/Motion.tsx`。
复制方式：本目录全部 .tsx → 工程 `src/info/`，同目录还要放 `tokens.tsx`、`Type.tsx`、`Motion.tsx`（组件用 `./tokens` `./Type` `./Motion` 引用）。

## 和 PPT 的区别（每个组件都守）
- 没有固定页眉：标题由口播或字幕说，版式只放内容。
- 一项一项跟口播出现：`beats` 填每项出现的帧（比说出那个词早约 5 帧）；不填就每 20 帧一项。
- 焦点跟着讲：`focus=[[帧, 第几项], ...]`，-1 = 全部恢复。焦点项染主色、亮一下；其余透明度 ×0.5、轻模糊。
- 项和项之间有因果：线先描到，下一项才出现；连上后粒子沿线流动。
- 两种尺寸：全幅 `w=1500 h=760`（插入间隔，人不在画面）；半幅 `w≈800`（人在一侧）。半幅时档位对比变成一档一行，流程变成竖排。
- 卡片按内容定高、整组居中，不撑满留空。

## 防单调（全部在 Info.tsx 公共零件里，所有组件自动带）
- 整组在 3D 里：镜头比第一项早 18 帧从侧面转进来，之后缓慢漂移；`flat` 关掉。
- 讲到的那项往前站：抬高 10px、放大 4%、背后亮一团主色光（`glow={false}` 关掉，宽横条用）。
- 背后光池：整组后面一团很淡的主色光，慢呼吸。
- 巨型衬字 `ghost`：只给稀疏版式用（时间线、大数字、循环、漏斗、光谱、网络）；卡片铺满的版式（档位、排名、前后对比、表格）会被挡住，不要给。
- 品牌出现就给每项上品牌色和官方图标（Item.color / icon，Ranked 的 Row.color，Matrix 的 Pt.color）。
- 金字塔分亮暗两个面，有体积。
- 灵动（第二次反馈"少了灵动感"后加，ItemShell 里）：每项落定后各自轻漂浮（≤4px / 0.35°，周期相位各不同）；进场时长每项 11–14 帧不一样；落位轻颤 1.8%；成为焦点时斜光扫过（传 `card=圆角`）。
- 错落：卡片类版式传 `loose`，每项固定一点倾斜（±1°）和高低差（≤12px），焦点时回正。表格、甘特、通知这类要整齐的传 `still`（不漂浮）。
- 文字只用 `textWrapStyle: balance`，不要写 `textWrap`（它会把父级的不换行冲掉，导致标签竖排）。

## 公共参数（Base）
`at` 第一项帧 · `beats?` · `focus?` · `outAt?` 离场帧（加速离开，逐项错 2 帧）· `w?` `h?` · `accent?` 主色（品牌出现用品牌色）

## 第一批 10 个
| 组件 | 文件 | 什么时候用 | 关键数据 |
|---|---|---|---|
| TierCompare | Compare | 会员方案、模型档位 | `tiers=[{t, price?, items[], hot?}]`，hot 档金色、高出一截 |
| BeforeAfter | Compare | 以前 vs 现在、手动 vs AI | `before/after={t, items[]}`；"现在"一出，"以前"自动压暗加删除线 |
| Matrix | Compare | 价格/能力定位 | `xAxis yAxis [低,高]`，`points=[{t,x,y(0–1),hot?}]`，`quads?` |
| Flow | Flow | 步骤、工作流 | `steps=[{t,sub?,icon?}]`，线描到才出下一格 |
| Timeline | Flow | 版本史、发展史 | `events=[{date,t,sub?,hot?}]`，主线跟着长 |
| Cycle | Flow | 循环、飞轮 | `steps`、`center?`，连完后亮点绕圈 |
| Funnel | Structure | 转化、筛选 | `stages=[{t,v?}]`，粒子往下掉越来越少 |
| Pyramid | Structure | 层级、档位高低 | `layers` 从塔尖往下写，出场从底层往上落 |
| Venn | Structure | 交集、"既要又要" | `sets`（2–3 个）、`overlap` 交集结论；`beats` 第 n+1 个是交集亮起 |
| Ranked | List | 跑分、排行榜 | `rows=[{t,v,unit?,sub?}]` 第一名在前；默认从末名往上加速出，第一名压轴 |

## 第二批 10 个
| 组件 | 文件 | 什么时候用 | 关键数据 |
|---|---|---|---|
| ProsCons | Table | 优缺点、值不值 | `pros[] cons[] verdict?`；beats 顺序 = 先优点再缺点，最后结论 |
| VsTable | Table | 几个产品逐项比 | `cols=[{t,icon?,color?,hot?}]`，`rows=[{t,cells:(true/false/文字)[]}]`；hot 列有竖光带 |
| Checklist | List2 | 自查、步骤完成 | `items`、`title?`；方框先铺好，讲到才打勾，进度数跟着涨 |
| KpiRow | List2 | 2–4 个关键数字 | `stats=[{v,pre?,suf?,label,decimals?,sep?,color?}]`；数字涨 + 手绘下划线，不用卡片 |
| Spectrum | List2 | 从便宜到贵、从弱到强 | `ends=[左,右]`，`points=[{t,x(0–1),sub?}]`，`colors?` |
| Stack | Space | 技术栈、分层架构 | `layers` 从最上层往下写；真 3D 平板从底层往上落；focus 编号按出现顺序（底层 = 0） |
| Bento | Space | 一个产品的几个亮点 | `cells=[{t,v?,sub?,icon?,c,r,cw?,rh?,hot?}]`，`cols=4 rows=3` 网格 |
| MindMap | Graph | 一个主题展开几个方面 | `center`，`branches=[{t,kids?,color?}]`，左右交替 |
| Network | Graph | 生态、连接关系 | `nodes=[{t,x,y,icon?,big?,color?}]`，`edges=[[a,b]]`；两端到了才连线 |
| Tree | Graph | 层级、方案分支 | `root`，`kids=[{t,sub?,kids?,color?}]`；子卡从线头翻下来 |

## 第三批 10 个
| 组件 | 文件 | 什么时候用 | 关键数据 |
|---|---|---|---|
| Callouts | Media | 截图上标几个功能点 | `src ratio`，`callouts=[{t,x,y(0–1),side?,sub?}]`；截图会推向当前点 |
| Notifs | Media | "一堆好处接连到账"、消息轰炸 | `items=[{app,t,icon?,time?,color?}]`，`max` 可见条数；新的压上来、旧的被挤下去 |
| QuoteWall | Media | 网友评论、用户反馈 | `quotes=[{t,who,icon?,likes?}]`；像拍在桌上落下 |
| LogoWall | Media | 生态、支持哪些平台 | `logos=[{icon,t?}]`，`cols`，`title?`；图标从四处飞进来排成墙 |
| CardDeck | Media | 几个用法/场景逐个揭晓 | `cards=Item[]`；从牌堆飞出、路上翻面、摊成扇面 |
| Nested | Path | 包含关系（AI ⊃ ML ⊃ 大模型） | `rings` 从外往里写 |
| Journey | Path | 使用过程、成长路线 | `stops=[{t,sub?,date?}]`；亮点沿 S 形路走到每站 |
| Gantt | Path | 排期、制作周期 | `scale` 时间刻度，`tasks=[{t,s,e,color?}]`，`today?` |
| NumList | List3 | 几条要点、规矩 | `items`；编号像老虎机滚出来，>4 项自动两列 |
| BigLeft | List3 | 一个结论数字 + 几条理由 | `hero={v,pre?,suf?,label}`，`items`；弧线把理由拢到大数字上 |

## Kallaway 60 种 → 我们的组件（没单独做的，用现有组件换参数就能出）
| Kallaway | 用 | Kallaway | 用 | Kallaway | 用 |
|---|---|---|---|---|---|
| agenda / toc / outline / summary | NumList / Checklist | beforeafter | BeforeAfter | bento / dashboard / statgrid | Bento |
| bigleft | BigLeft | callouts | Callouts | cardrow5 / tricards / split3 / deck2 / deck3 | Bento（一行）/ CardDeck |
| checklist | Checklist | cycle | Cycle | duallist / proscons | ProsCons |
| featurecompare / vstable | VsTable | featuregrid / grid6 / grid9 / iconlist | Bento / LogoWall | flashcards | CardDeck |
| flow / pipeline / steps | Flow | funnel | Funnel | gantt | Gantt |
| journey / roadmap / milestones / phases | Journey / Timeline | kpirow | KpiRow | layers / levels | Stack / Pyramid |
| legend | Matrix 的 quads | logowall | LogoWall | mappoints | Network（节点按地图坐标摆） |
| matrix / quad | Matrix | mindmap | MindMap | nested | Nested |
| network | Network | notifs | Notifs | numlist | NumList |
| orgchart / tree | Tree | pricing / tiercompare | TierCompare | profiles / quotegrid | QuoteWall |
| pyramid | Pyramid | ranked | Ranked | spectrum | Spectrum |
| spotlightcard | Bento 单格 hero / BigLeft | timeline | Timeline | venn | Venn |


