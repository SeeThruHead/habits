import type { Html, HtmlBuilder } from "foldkit/html"
import { TrendChart } from "../../../components/data/Charts.ts"
import { BigNumber, Stat, StatRow } from "../../../components/data/Stat.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { lastDays, visibleDays, weeklyAverages } from "../../../lib/series.ts"
import { colors } from "../../../theme/tokens.stylex.ts"
import { days, hasPrevious, overall, previousScore, scoreOf, scoredDays, signed } from "../data.ts"
import type { View } from "../data.ts"

const bestOf = (weekly: ReadonlyArray<number>): string => {
  const finished = weekly.slice(0, -1)

  return finished.length === 0 ? "–" : String(Math.max(...finished.map((value) => Math.round(value * 100))))
}

export const ScoreTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const values = overall(view.data)
  const counted = scoredDays(view)
  const score = scoreOf(values, counted)
  const previous = previousScore(values, days(view))
  const tracked = Math.min(visibleDays(26, view.data.elapsedInWeek), view.data.activeDays + view.data.elapsedInWeek - 1)
  const weekly = weeklyAverages(lastDays(values, visibleDays(Math.ceil(tracked / 7), view.data.elapsedInWeek)))
  const allDone = lastDays(values, counted).filter((value) => value >= 0.999).length

  return [
    TileHeader(h, {
      title: "Score",
      note: counted < days(view) ? `since you started, ${counted} days` : `last ${view.weeks} weeks`
    }),
    StatRow(h, {
      children: [
        BigNumber(h, { look: view.look, value: String(score) }),
        ...(hasPrevious(view)
          ? [
              Stat(h, {
                value: signed(score - previous),
                label: `vs the ${view.weeks} weeks before`,
                tone: score >= previous ? "up" : "down"
              })
            ]
          : []),
        Stat(h, { value: bestOf(weekly), label: "best week" }),
        Stat(h, { value: String(allDone), label: "days with everything done" })
      ]
    }),
    TrendChart(h, { hue: colors.accent, values: weekly, height: 110 })
  ]
}
