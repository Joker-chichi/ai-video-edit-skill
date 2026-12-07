# 通用数字组件

每期开工：把 `Num.tsx` 和 `../type/Type.tsx` 一起复制到工程 `src/`（Num 依赖 Type 的字体和缓动）。
规矩：画面里的静态数字一律动起来；不装卡片；落定那一下带约 6% 回弹，之后只留轻微漂浮。颜色按内容选（`NC` 里有冰川蓝、金、绿、红、Claude 橙）。

时间约定和 Type.tsx 一样：`t` = 组件出现后经过的秒数（小于 0 时不显示），`T` = 全局秒数（用于漂浮）。数字落定的那一刻，卡在嘴里说出这个数的时候。

| 组件 | 用在哪 | 关键参数 |
|---|---|---|
| `Counter` | 播放量、价格、任何一个大数字 | `to` `from` `dur` `unit` `mode='roll'`（老虎机逐位滚）或 `'smooth'`；`dec` 小数位 |
| `Gauge` | 门槛、难度、风险从高降到低（或反过来） | `from` `to` `swingAt`（停几秒再甩）`label` `zones` 颜色段 |
| `BarCompare` | 前后对比、A/B 对比 | `bars=[{v,label,unit}]`，最后一根高亮；`tag` 结论标签 + 弧形箭头 |
| `Ring` | 百分比、额度、进度 | `pct` `label` `color` |
| `Stepper` | 1→3→4 这种分几步涨的数 | `steps=[[秒,值],...]` `label` `unit`；`dots` 会一颗颗弹出 |
| `CellGrid` | "40 小时里占 17 小时"这种部分占整体 | `total` `lit` `cols` `caption` |

