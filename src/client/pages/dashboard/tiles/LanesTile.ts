import type { Html, HtmlBuilder } from "foldkit/html"
import { LaneAxisRow, LaneRow } from "../../../components/data/LaneRow.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { hueVar } from "../../../theme/themes.ts"
import { colors } from "../../../theme/tokens.stylex.ts"
import { categoryValues, days, laneOf, overall, percentText, scoreOf } from "../data.ts"
import type { View } from "../data.ts"

export const LanesTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => [
  TileHeader(h, { title: "By category", note: view.weeks > 4 ? "each dot is a week" : "each dot is a day" }),
  LaneRow(h, {
    name: "All habits",
    score: percentText(scoreOf(overall(view.data), days(view))),
    lane: laneOf(view, colors.accent, overall(view.data))
  }),
  ...view.data.categories.map((category) => {
    const values = categoryValues(view.data, category.id)

    return LaneRow(h, {
      name: category.name,
      score: percentText(scoreOf(values, days(view))),
      lane: laneOf(view, hueVar(category.hue), values)
    })
  }),
  LaneAxisRow(h, { look: view.look, weekLabels: view.data.weekLabels, weeks: view.weeks })
]
