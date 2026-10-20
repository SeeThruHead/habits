import { slotLabels } from "../../../lib/wording.ts"
import type { Html, HtmlBuilder } from "foldkit/html"
import { HeatmapLane } from "../../../components/data/Heatmap.ts"
import { Dot, Item, ItemBlock, Label, List, Value } from "../../../components/data/Item.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { hueVar } from "../../../theme/themes.ts"
import { days, laneOf, percentText, scoreOf, slotProgress, slotValues } from "../data.ts"
import type { Slot } from "../../../../domains/catalogue/Habit.ts"
import type { View } from "../data.ts"

export const SlotTile = <M>(h: HtmlBuilder<M>, view: View, slot: Slot): ReadonlyArray<Html> => {
  const habits = view.data.habits.filter((habit) => habit.slot === slot)
  const values = slotValues(view.data, slot)
  const today = slotProgress(view.data, slot)

  return [
    TileHeader(h, {
      title: slotLabels[slot],
      note: `${percentText(scoreOf(values, days(view)))}% · today ${today.done}/${today.due}`
    }),
    List(h, {
      children: habits.map((habit) =>
        ItemBlock(h, {
          children: [
            Item(h, {
              children: [
                Dot(h, { hue: hueVar(habit.hue), hollow: habit.kind === "avoid" }),
                Label(h, { text: habit.name }),
                Value(h, { text: `${percentText(scoreOf(habit.values, days(view)))}%` })
              ]
            }),
            HeatmapLane(h, { ...laneOf(view, hueVar(habit.hue), habit.values), weekly: true })
          ]
        })
      )
    })
  ]
}
