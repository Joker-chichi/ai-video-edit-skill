# 通用道具因果组件

每期开工：把 `Props.tsx` 和 `../type/Type.tsx` 一起复制到工程 `src/`。
来由：视觉规矩第 4 条，元素之间要有因果。每个组件都是"一个道具 + 它被作用"，动作发生的时刻（各组件的 `xxxAt`）卡在嘴里说出那个词的那一刻。

| 组件 | 因果 | 适合的口播 | 关键参数 | 音效 |
|---|---|---|---|---|
| `CutBadge` | 剪刀过来剪断挂绳，工牌掉出画面 | "绝对不是会用 AI 的人" | `cutAt` `title` `sub` `color` `rope`（绳长，放在 y = rope 处就从画面顶上垂下） | snip + whoosh |
| `TodoClear` | 进度条跑满，待办数一路减到 0，盖章"清空" | "AI 帮你干完了" | `from` `startAt` `dur` `title` | success / stamp |
| `Toggle` | 开关到点拨过去 | "少用 AI" | `flipAt` `label` `on`（初始状态）`onText` `offText` | click |
| `FlipCards` | 光扫过一排问号牌，翻开一张，其余变暗 | "路由到哪个模型""猜猜是谁" | `cards=[{front,color}]` `pick` `flipAt` | flip |
| `HireRow` | 按"+ 招人"，新成员从按钮飞进队列，人数 +1 | "再建一个 Bot" | `members=[{name,color,at}]`（at=0 是一开始就在） | pop |
| `QuestionSwarm` | 问题气泡围着人一个个冒出来，避开人脸 | "全民都关心的问题" | `qs=[[文字,秒,高亮]]` `cx` `cy`（传人脸屏幕坐标，可以用 Person.tsx 的 `toScreen`） | 轻 pop 连发 |

规矩：同一时刻只有一个主动作；工牌、开关、按钮、牌这类"像界面的东西"可以有底色，其余不加框。

