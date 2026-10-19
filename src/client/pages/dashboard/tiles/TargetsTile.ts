import type { Html, HtmlBuilder } from "foldkit/html"
import { Item, Label, List, Value } from "../../../components/data/Item.ts"
import { Pips } from "../../../components/data/Meter.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { hueVar } from "../../../theme/themes.ts"
import { doHabits } from "../data.ts"
import type { View } from "../data.ts"

export const TargetsTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => [
  TileHeader(h, { title: "This week", note: "Sunday to Saturday" }),
  List(h, {
    children: doHabits(view.data)
      .filter((habit) => habit.perWeek < 7)
      .map((habit) =>
        Item(h, {
          children: [
            Label(h, { text: habit.name }),
            Pips(h, { hue: hueVar(habit.hue), total: habit.perWeek, filled: habit.doneThisWeek }),
            Value(h, { text: `${habit.doneThisWeek}/${habit.perWeek}` })
          ]
        })
      )
  })
]
