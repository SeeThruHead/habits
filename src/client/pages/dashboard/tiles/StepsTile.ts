import type { Html, HtmlBuilder } from "foldkit/html"
import { BarChart } from "../../../components/data/Charts.ts"
import { Detail } from "../../../components/data/Item.ts"
import { Stat, StatRow } from "../../../components/data/Stat.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { colors } from "../../../theme/tokens.stylex.ts"
import type { View } from "../data.ts"

export const StepsTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const recent = view.data.steps.slice(-28)
  const goal = view.data.stepGoal
  const met = recent.filter((count) => count >= goal).length
  const mean = Math.round(recent.reduce((sum, count) => sum + count, 0) / Math.max(1, recent.length))

  if (recent.every((count) => count === 0))
    return [
      TileHeader(h, { title: "Steps", note: "from Apple Health" }),
      Detail(h, { text: "Steps show up here once Apple Health sends them." })
    ]

  return [
    TileHeader(h, { title: "Steps", note: "from Apple Health, last 4 weeks" }),
    StatRow(h, {
      children: [
        Stat(h, { value: mean.toLocaleString("en-CA"), label: "average a day" }),
        Stat(h, { value: `${met} of ${recent.length}`, label: `days over ${goal.toLocaleString("en-CA")}` })
      ]
    }),
    BarChart(h, { hue: colors.sage, values: recent, max: Math.max(goal * 1.6, ...recent), height: 120, goal })
  ]
}
