import type { Html, HtmlBuilder } from "foldkit/html"
import { Detail, Item, Label, List, Value } from "../../../components/data/Item.ts"
import { Pips } from "../../../components/data/Meter.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { hueVar } from "../../../theme/themes.ts"
import { doHabits } from "../data.ts"
import type { View } from "../data.ts"

export const TargetsTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const weekly = doHabits(view.data).filter((habit) => habit.perWeek < 7)
  if (weekly.length === 0)
    return [
      TileHeader(h, { title: "This week", note: "Sunday to Saturday" }),
      Detail(h, { text: "Habits you do a few times a week show their progress here." })
    ]

  return [
    TileHeader(h, { title: "This week", note: "Sunday to Saturday" }),
    List(h, {
      children: weekly.map((habit) =>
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
}
