import type { Html, HtmlBuilder } from "foldkit/html"
import { HeatmapLane } from "../../../components/data/Heatmap.ts"
import { Detail, Dot, Item, Label, List, Value } from "../../../components/data/Item.ts"
import { Meter } from "../../../components/data/Meter.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { columnAverage } from "../../../lib/series.ts"
import { hueVar } from "../../../theme/themes.ts"
import { days, laneOf, scoreOf } from "../data.ts"
import type { View } from "../data.ts"

export const GroupTile = <M>(h: HtmlBuilder<M>, view: View, id: string): ReadonlyArray<Html> => {
  const group = view.data.groups.find((candidate) => candidate.id === id)
  if (group === undefined) return [TileHeader(h, { title: "Group removed" })]
  const members = view.data.habits.filter((habit) => group.members.includes(habit.id))
  const together = columnAverage(members.map((habit) => habit.values)).map((value) => (value >= 0.999 ? 1 : value / 2))

  return [
    TileHeader(h, { title: group.name, note: `${scoreOf(together, days(view))}%` }),
    Detail(h, { text: group.rule }),
    HeatmapLane(h, laneOf(view, hueVar(group.hue), together)),
    List(h, {
      children: members.map((habit) =>
        Item(h, {
          children: [
            Dot(h, { hue: hueVar(habit.hue) }),
            Label(h, { text: habit.name }),
            Meter(h, { hue: hueVar(habit.hue), share: scoreOf(habit.values, days(view)) / 100 }),
            Value(h, { text: `${scoreOf(habit.values, days(view))}%` })
          ]
        })
      )
    })
  ]
}
