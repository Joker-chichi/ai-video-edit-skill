# 动效基础件（Motion.tsx + UiCursor.tsx）

每期开工：`Motion.tsx`、`UiCursor.tsx` → `src/`；`grain/` → `public/grain/`。
参数来源：motionmaxxing 对 53 段专业动效的逐帧测量（30fps 中位数），按"别急"的节奏取偏慢一档。规矩写在 `references/visual.md` 的"动效参数"和"画面质感"两节。

## Motion.tsx
| 名字 | 用途 |
|---|---|
| `EZ.snapSettle / softLand / glide / accelExit / gentleIn / inOut / cruise` | 每个角色用自己的曲线：主角进场 snapSettle，普通落地 softLand，离场 accelExit，镜头推拉 inOut，背景漂移 cruise |
| `popOver(t)` | 晚、小、慢的"探过头再回来"（峰值 1.08 在 72% 处），只给落位那一下 |
| `motionStyle(f, {at, from, outAt, to, hero})` | 进场 + 出场一条龙：靠位移、缩放、模糊进场，透明度只当 5 帧辅助；出场加速，最后 5 帧才淡 |
| `staggerAt(i, start, gaps)` | 错峰，默认间隔 3、2、2、3、2、2、3 帧（不均匀） |
| `accelStaggerAt(i, start)` | 批量进场越来越快（发牌感），满了停 0.5 秒再切 |
| `alive(f, since)` | 停住时保留一样活的东西（慢缩放 + 微漂移），返回 transform 字符串 |
| `hitScale(f, at)` | 被点的东西：2 帧压到 0.82、停 2 帧、8 帧弹回，不过头 |
| `glowAt / glowShadow` | 事件光：3 帧到峰值，约 0.3 秒衰减；只在事件发生时亮 |
| `<Sweep at>` | 扫光，裁在圆角里；一个镜头最多给主角一次 |
| `<Grain>` / `<Vignette>` | 颗粒（零均值，不抬黑位，默认 0.35）/ 轻暗角；放合成最上层、字幕之下 |
| `<Smear vx vy>` + `velocity(pos, f)` | 沿运动方向的拖影，速度 > 6px/帧才加，只模糊一次、不偏色 |
| `maxPush(srcW, displayW)` | 截图最多能推近多少倍还不糊 |

## UiCursor.tsx
`<UiCursor path={[{f, x, y}, ...]} clicks={[帧]} exitAt={帧} />`：大号带模糊从右下进场再缩回，沿弧线走、箭头随速度倾斜，到点先停再按（2 帧压、3 帧弹），最后加速冲出画面。坐标是箭头尖端。
- 放最上层、在镜头组外面；全片一种光标；同一时间只有一个；不用水波纹圈。
- 被点的东西用 `hitScale(f, 按下帧 + 2)` 在光标最低点同一帧压扁；反馈出现在界面上（变色、事件光）。
- 镜头要推近到按钮，先推完再按。

## 实测结论
- **截图推近不会因为 3D 变糊**：网页文字推近 2.57 倍清晰度不变，CSS `zoom` 等技巧没有区别（shotcraft 说的问题在我们的渲染方式下不存在）。真正的上限是源图分辨率：源图宽度 ≥ 显示宽度 × 最大推近倍数。
- **`@remotion/motion-blur` 的 CameraMotionBlur 不用**：16 次采样各压到 1/16 再叠加，暗底 8 位量化严重，卡片 (27,29,35) 跳成 (35,35,35)，开关那一帧会闪；渲染还慢约 2.6 倍。改用 `<Smear>`。
- **颗粒会抬高码率**：5 秒测试片从约 13MB 涨到 21MB（强度 0.55 时），默认降到 0.35。
