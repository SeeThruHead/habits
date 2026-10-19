import type { Html, HtmlBuilder } from "foldkit/html"
import { TrendChart } from "../../../components/data/Charts.ts"
import { BigNumber, Stat, StatRow } from "../../../components/data/Stat.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { lastDays } from "../../../../kernel/Series.ts"
import * as Progress from "../../../lib/progress.ts"
import { colors } from "../../../theme/tokens.stylex.ts"
import {
  days,
  hasPrevious,
  overall,
  percentText,
  previousScore,
  scoreOf,
  signed,
  trackedIn,
  weeklyTrend
} from "../data.ts"
import type { View } from "../data.ts"

const bestOf = (weekly: ReadonlyArray<number>): string => {
  const finished = weekly.slice(0, -1)

  return finished.length === 0 ? "–" : String(Math.max(...finished.map((value) => Math.round(value * 100))))
}

const comparison = (score: number | null, previous: number | null, weeks: number) => {
  if (score === null) return []
  if (previous === null) return []

  return [
    {
      value: signed(score - previous),
      label: `vs the ${weeks} weeks before`,
      tone: score >= previous ? "up" : "down"
    } as const
  ]
}

export const ScoreTile = <M>(h: HtmlBuilder<M>, view: View): ReadonlyArray<Html> => {
  const values = overall(view.data)
  const window = days(view)
  const score = scoreOf(values, window)
  const tracked = trackedIn(values, window)
  const previous = hasPrevious(values, window) ? previousScore(values, window) : null
  const weekly = weeklyTrend(values, view.data.elapsedInWeek)

  return [
    TileHeader(h, {
      title: "Score",
      note: tracked < window ? `since tracking began, ${tracked} days` : `last ${view.weeks} weeks`
    }),
    StatRow(h, {
      children: [
        BigNumber(h, { look: view.look, value: percentText(score) }),
        ...comparison(score, previous, view.weeks).map((stat) => Stat(h, stat)),
        Stat(h, { value: bestOf(weekly), label: "best week" }),
        Stat(h, { value: String(Progress.fullDays(lastDays(values, window))), label: "days with everything done" })
      ]
    }),
    TrendChart(h, { hue: colors.accent, values: weekly, height: 110 })
  ]
}
