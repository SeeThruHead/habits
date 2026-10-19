import type { Html, HtmlBuilder } from "foldkit/html"
import { BarChart } from "../../../components/data/Charts.ts"
import { Dot, Item, ItemBlock, Label, List, Value } from "../../../components/data/Item.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { lastDays, visibleDays, weeklyAverages } from "../../../lib/series.ts"
import { hueVar } from "../../../theme/themes.ts"
import type { View } from "../data.ts"

export const SlipsTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => [
  TileHeader(h, { title: "Avoiding", note: "slips per week, last 12 weeks" }),
  List(h, {
    children: view.data.habits
      .filter((habit) => habit.kind === "avoid")
      .map((habit) => {
        const weekly = weeklyAverages(lastDays(habit.values, visibleDays(12, view.data.elapsedInWeek))).map((value) =>
          Math.round(value * 7)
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
            BarChart(h, { hue: hueVar(habit.hue), values: weekly, max: 7, height: 44 })
          ]
        })
      })
  })
]
