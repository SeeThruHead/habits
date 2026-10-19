import type { Html, HtmlBuilder } from "foldkit/html"
import { BarChart } from "../../../components/data/Charts.ts"
import { Stat, StatRow } from "../../../components/data/Stat.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { colors } from "../../../theme/tokens.stylex.ts"
import type { View } from "../data.ts"

export const StepsTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const recent = view.data.steps.slice(-28)
  const met = recent.filter((count) => count >= 10000).length
  const mean = Math.round(recent.reduce((sum, count) => sum + count, 0) / Math.max(1, recent.length))

  return [
    TileHeader(h, { title: "Steps", note: "from Apple Health, last 4 weeks" }),
    StatRow(h, {
      children: [
        Stat(h, { value: mean.toLocaleString("en-CA"), label: "average a day" }),
        Stat(h, { value: `${met} of ${recent.length}`, label: "days over 10,000" })
      ]
    }),
    BarChart(h, { hue: colors.sage, values: recent, max: 16000, height: 120, goal: 10000 })
  ]
}
