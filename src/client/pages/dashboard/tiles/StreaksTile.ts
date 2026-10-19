import type { Html, HtmlBuilder } from "foldkit/html"
import { Detail, Dot, Item, Label, List, Value } from "../../../components/data/Item.ts"
import { Meter } from "../../../components/data/Meter.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { hueVar } from "../../../theme/themes.ts"
import { doHabits } from "../data.ts"
import type { View } from "../data.ts"

export const StreaksTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const top = doHabits(view.data)
    .filter((habit) => habit.streak > 1)
    .toSorted((a, b) => b.streak - a.streak)
    .slice(0, 6)
  const longest = Math.max(1, ...top.map((habit) => habit.streak))

  return [
    TileHeader(h, { title: "Streaks", note: "days in a row" }),
    ...(top.length === 0 ? [Detail(h, { text: "No streaks yet. Finish a habit two days running to start one." })] : []),
    List(h, {
      children: top.map((habit) =>
        Item(h, {
          children: [
            Dot(h, { hue: hueVar(habit.hue) }),
            Label(h, { text: habit.name }),
            Meter(h, { hue: hueVar(habit.hue), share: habit.streak / longest }),
            Value(h, { text: String(habit.streak) })
          ]
        })
      )
    })
  ]
}
