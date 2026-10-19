import type { Html, HtmlBuilder } from "foldkit/html"
import { TrendChart } from "../../../components/data/Charts.ts"
import { BigNumber, Stat, StatRow } from "../../../components/data/Stat.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { lastDays, visibleDays, weeklyAverages } from "../../../lib/series.ts"
import { colors } from "../../../theme/tokens.stylex.ts"
import { days, overall, previousScore, scoreOf, signed } from "../data.ts"
import type { View } from "../data.ts"

export const ScoreTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const values = overall(view.data)
  const score = scoreOf(values, days(view))
  const previous = previousScore(values, days(view))
  const weekly = weeklyAverages(lastDays(values, visibleDays(26, view.data.elapsedInWeek)))
  const best = Math.max(...weekly.slice(0, -1).map((value) => Math.round(value * 100)))
  const allDone = lastDays(values, days(view)).filter((value) => value >= 0.999).length

  return [
    TileHeader(h, { title: "Score", note: `last ${view.weeks} weeks` }),
    StatRow(h, {
      children: [
        BigNumber(h, { look: view.look, value: String(score) }),
        ...(values.length >= days(view) * 2
          ? [
              Stat(h, {
                value: signed(score - previous),
                label: `vs the ${view.weeks} weeks before`,
                tone: score >= previous ? "up" : "down"
              })
            ]
          : []),
        Stat(h, { value: String(best), label: "best week this half year" }),
        Stat(h, { value: String(allDone), label: "days with everything done" })
      ]
    }),
    TrendChart(h, { hue: colors.accent, values: weekly, height: 110 })
  ]
}
