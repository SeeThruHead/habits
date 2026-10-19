import type { Html, HtmlBuilder } from "foldkit/html"
import { BarChart } from "../../../components/data/Charts.ts"
import { Detail, Dot, Item, ItemBlock, Label, List, Value } from "../../../components/data/Item.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { chunk, lastDays } from "../../../../kernel/Series.ts"
import { visibleDays } from "../../../lib/series.ts"
import { hueVar } from "../../../theme/themes.ts"
import type { View } from "../data.ts"

export const SlipsTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const avoided = view.data.habits.filter((habit) => habit.kind === "avoid")
  if (avoided.length === 0)
    return [
      TileHeader(h, { title: "Avoiding", note: "slips per week" }),
      Detail(h, { text: "Habits you're trying to avoid show their slips here." })
    ]

  return [
    TileHeader(h, { title: "Avoiding", note: "slips per week, last 12 weeks" }),
    List(h, {
      children: avoided.map((habit) => {
        const weekly = chunk(lastDays(habit.slips, visibleDays(12, view.data.elapsedInWeek)), 7).map((week) =>
          week.reduce((sum, slips) => sum + slips, 0)
        )

        return ItemBlock(h, {
          children: [
            Item(h, {
              children: [
                Dot(h, { hue: hueVar(habit.hue), hollow: true }),
                Label(h, { text: habit.name }),
                Value(h, { text: `${weekly.at(-2) ?? 0} last week` })
              ]
            }),
            BarChart(h, { hue: hueVar(habit.hue), values: weekly, max: Math.max(7, ...weekly), height: 44 })
          ]
        })
      })
    })
  ]
}
