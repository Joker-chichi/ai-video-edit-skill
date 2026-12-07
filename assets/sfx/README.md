# 音效库 + 铺音效系统

解决"音效单调、就那几个"：41 类、439 个可商用音效，每次随机换变体、微调音高和音量，按主次分轻重，whoosh 最响那一下对准画面。

## 目录
| 路径 | 是什么 |
|---|---|
| `lib/<类>/<类>_NN.wav` | 音效库（48k 立体声，已裁静音、限长、统一响度） |
| `lib/index.json` | 每个音效的来源、原名、时长、最响时刻、频段等指标 |
| `lib/来源与授权.md` | 逐个文件的来源与授权（Mixkit 免费授权 / Kenney CC0，都可商用、不用署名） |
| `lib/rejects.txt` | 你听试听卷后不要的编号，一行一个（如 `pop_07`），重跑 `tools/make_index.py` 生效 |
| `sfxIndex.json` | 精简索引（剔除 rejects 后），给下面两个文件用 |
| `sfxPlan.mjs` | 编排算法：cue → 具体文件、音量、音高、起点 |
| `Sfx.tsx` | Remotion 组件 `<SfxTrack cues={...} />` |
| `tools/` | 入库、试听卷、检查图脚本 |
| `_download/` | 原始下载（不直接用） |

## 每期怎么用
1. `lib/` 复制到工程 `public/sfx/`；`Sfx.tsx`、`sfxPlan.mjs`、`sfxIndex.json` 复制到 `src/`。（不能用 junction，Remotion 打包时复制不了）
2. 在 `src/sfxCues.json` 写 cue，一条一个事件：
   ```json
   {"at": 6.8, "cat": "stamp", "tier": "main", "note": "清空 盖章"}
   {"at": 7.3, "cat": "notify", "tier": "support"}
   {"at": 10.0, "cat": "whoosh", "tier": "main", "note": "人物缩进小窗"}
   ```
   - `at`：动作发生那一刻（画面变化那一帧 / 说出那个字），不是音效开始的时间。
   - `tier`：`main` 主动作（实），`support` 配角（-10 dB），`ambient` 环境（-18 dB）。同一时刻只有一个 main。
   - `align`：whoosh / riser / rewind / up / sparkle / drumroll / suspense 默认 `peak`（最响那一下对准 at，自动提前开始），其他默认 `start`。
   - `size`：`s` / `m` / `l` 按时长挑轻重（小标签 pop 用 s，大卡片用 l）。
   - `pick`：指定第几个变体；不写就随机，并避开同类最近用过的 6 个。
   - `db`：单条增减。
3. 合成里放 `<SfxTrack cues={cues as Cue[]} />`。整体音量默认 ×0.55（音效偏大是最常见的反馈）。
4. **交付前出检查图**：
   ```
   node <skill>/assets/sfx/tools/dump_plan.mjs src/sfxCues.json > out/sfx_plan.json
   python -I <skill>/assets/sfx/tools/sfx_timeline.py out/sfx_plan.json public/voice.wav out/sfx_timeline.png --stem out/sfx_stem.wav
   ```
   图上：灰 = 人声，橙 = 主动作，蓝 = 配角，深灰 = 环境，横线 = 提前量；红色提醒：盖人声 / 太密 / 撞车 / 重复。提醒清零再交。

## 变化从哪来
- 变体：每类 1–33 个，随机挑、不连着重复。
- 音高：主动作 ±3%，配角和环境 ±5%（`toneFrequency`，只在渲染时生效，Studio 预览听不到）。
- 音量：主动作 ±1 dB，配角和环境 ±2 dB。固定种子，重渲结果一样。
- 有些类天生冲，默认先压：盖章 -4、重击 -3、whoosh -3、打字 -6、掌声 -6、悬念 -6（`sfxPlan.mjs` 的 `CAT_DB`）。

## "盖人声"的标准从哪来
我听不到声音，用数字代替耳朵：以一版认可过的混音为准（旧库 ×0.55 时，主动作最响 100ms 约比人声高 7 dB），超过就提醒：主动作 > +9 dB、配角 > +3 dB、环境 > -3 dB（两边都去掉 120Hz 以下再比）。创作者听完觉得哪里大或小，就改这几个数。

## 41 类
结构节奏：whoosh 转场呼啸、impact 重击、riser 上扬、up 短上扬、rewind 倒带、scratch 唱片刹车、glitch 故障、censor 消音哔
重点提示：ding 叮、sparkle 闪耀、correct 正确、wrong 错误、notify 通知、tick 倒计时
元素界面：pop 啵、appear 弹出、dismiss 收起、click 点击、toggle 开关、typing 打字、camera 快门、paper 纸张翻页、flip 翻牌、stamp 盖章敲击、boing 弹簧、scroll 滚动
情绪综艺（点缀）：question 疑问、suspense 悬念、heartbeat 心跳、drumroll 鼓点滚奏、joke 包袱鼓点、win 成就、applause 掌声、cricket 冷场、gasp 倒吸气
题材拟音：coin 金币到账、lock 上锁、glass 玻璃、robot 机器人、power 启动、scan 扫描

## 重建
```
python -I tools/build_lib.py      # _download → lib（会清掉编号重排，rejects 要按新编号重标）
python -I tools/make_index.py     # lib + rejects → sfxIndex.json
python -I tools/make_audition.py <工程>/src/sfxAudition.json   # 试听卷数据
python -I tools/audition_audio.py <sfxAudition.json> <out.wav> # 试听卷音轨
```
新增音效：Mixkit 在 `tools/mixkit_pick.txt` 加编号再下载；Kenney 在 `build_lib.py` 的 `KENNEY_RULES` 加规则。

## 出片时（重要，踩过）
长片里放几百个 `<Audio>`（人声 + SfxTrack）会占满浏览器连接，字体加载不出来，渲染卡死或悄悄用后备字体。所以：
1. 合成加 `withAudio` 开关，出片时 `--props='{"withAudio":false}' --muted` 只渲画面（分 500 帧一段渲、失败重试、再 concat）。
2. 声音离线混：`node tools/dump_plan.mjs src/sfxCues.json > out/plan.json`，再 `python -I tools/mix_audio.py out/plan.json public/voice.wav out/voice_sfx.wav --dur <秒>`。
3. 画面 + voice_sfx.wav 合成后走 `mix.sh` 混 BGM、统一 -14 LUFS。
Studio 预览时 withAudio 默认开着，照常能听。
