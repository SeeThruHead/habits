import type { Html, HtmlBuilder } from "foldkit/html"
import { Detail, Dot, Item, ItemBlock, Label, List, Value } from "../../../components/data/Item.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { hueVar } from "../../../theme/themes.ts"
import { doHabits, previousScore, scoreOf, settledFor, signed } from "../data.ts"
import type { DashHabit, View } from "../data.ts"

const adviceFor = (habit: DashHabit, recent: number): string => {
  if (recent < 35) return `Done ${recent}% of the time. Make it easier, or archive it?`
  if (habit.perWeek === 7) return "Slipping. Try 5 times a week instead of every day?"

  return "Slipping lately. Move it to a different time of day?"
}

export const AttentionTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  if (view.data.activeDays < settledFor)
    return [
      TileHeader(h, { title: "Needs attention", note: "last 4 weeks" }),
      Detail(h, { text: "Suggestions start after two weeks of tracking." })
    ]

  const slipping = doHabits(view.data)
    .map((habit) => {
      const recent = scoreOf(habit.values, 28)

      return { habit, recent, delta: recent - previousScore(habit.values, 28) }
    })
    .filter(({ recent, delta }) => recent < 35 || delta <= -10)
    .toSorted((a, b) => a.delta - b.delta)
    .slice(0, 4)

  return [
    TileHeader(h, { title: "Needs attention", note: "last 4 weeks" }),
    List(h, {
      children:
        slipping.length === 0
          ? [Detail(h, { text: "Everything is holding steady." })]
          : slipping.map(({ habit, recent, delta }) =>
              ItemBlock(h, {
                children: [
                  Item(h, {
                    children: [
                      Dot(h, { hue: hueVar(habit.hue) }),
                      Label(h, { text: habit.name }),
                      Value(h, { text: delta === 0 ? `${recent}%` : signed(delta), warn: true })
                    ]
                  }),
                  Detail(h, { text: adviceFor(habit, recent) })
                ]
              })
            )
    })
  ]
}
