import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { chunk, lastDays } from "../../../kernel/Series.ts"
import { weeklyScores } from "../../lib/progress.ts"
import { isWeekly, visibleDays } from "../../lib/series.ts"
import { sx, sxv } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  lane: { display: "flex", gap: "5px", height: "16px", alignItems: "center" },
  crispLane: { gap: "3px", height: "20px", alignItems: "flex-end" },
  calmLane: { gap: 0, height: "12px", borderRadius: "999px", overflow: "hidden" },
  bigLane: { height: "22px" },
  calmBigLane: { height: "18px" },
  week: { flex: 1, display: "flex", gap: "2px", height: "100%", alignItems: "center", justifyContent: "space-between" },
  weeklyRow: { gap: "5px" },
  crispWeek: { gap: "1px", alignItems: "flex-end" },
  crispWeeklyRow: { gap: "3px" },
  calmWeek: { gap: 0 },
  cell: { flex: 1, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", minWidth: 0 },
  crispCell: { alignItems: "flex-end" },
  dot: {
    width: "min(var(--size), 100%)",
    height: "auto",
    aspectRatio: "1",
    borderRadius: "999px",
    backgroundColor: "color-mix(in oklab, var(--cat) var(--mix), var(--empty))"
  },
  bar: {
    width: "100%",
    height: "var(--size)",
    borderRadius: "1px",
    backgroundColor: "color-mix(in oklab, var(--cat) var(--mix), var(--line))"
  },
  strip: { width: "100%", height: "100%", backgroundColor: "color-mix(in oklab, var(--cat) var(--mix), var(--empty))" },
  future: { backgroundColor: "transparent" },
  futureDot: {
    backgroundColor: "transparent",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    boxSizing: "border-box"
  },
  axis: { display: "flex", gap: "5px", marginTop: "6px" },
  crispAxis: { gap: "3px" },
  calmAxis: { gap: 0 },
  axisLabel: { flex: 1, fontSize: "11px", color: colors.inkFaint, whiteSpace: "nowrap", overflow: "visible" }
})

export type HeatmapLaneProps = {
  readonly look: Look
  readonly hue: string
  readonly values: ReadonlyArray<number | null>
  readonly weeks: number
  readonly elapsedInWeek: number
  readonly big?: boolean
  readonly maxDot?: number
  readonly weekly?: boolean
}

const cellVars = (lane: HeatmapLaneProps, value: number) => {
  const scale = lane.big === true ? 1.3 : 1
  const grow = lane.maxDot ?? 9
  if (lane.look === "soft")
    return { "--size": `${(4 + value * grow) * scale}px`, "--mix": `${value === 0 ? 0 : 35 + value * 65}%` }
  if (lane.look === "crisp") return { "--size": `${(2 + value * 14) * scale}px`, "--mix": `${value === 0 ? 0 : 100}%` }

  return { "--size": "100%", "--mix": `${value * 100}%` }
}

const markFor = (look: Look) => {
  if (look === "soft") return styles.dot
  if (look === "crisp") return styles.bar

  return styles.strip
}

const futureFor = (look: Look) => (look === "soft" ? styles.futureDot : styles.future)

const cell = <M>(h: HtmlBuilder<M>, lane: HeatmapLaneProps, value: number | null | undefined): Html =>
  h.div(sx(h, styles.cell, lane.look === "crisp" && styles.crispCell), [
    value === undefined || value === null
      ? h.div(sxv(h, cellVars(lane, 0), markFor(lane.look), futureFor(lane.look)), [])
      : h.div(sxv(h, cellVars(lane, value), markFor(lane.look)), [])
  ])

const groupsFor = (lane: HeatmapLaneProps): ReadonlyArray<ReadonlyArray<number | null | undefined>> => {
  const recent = lastDays(lane.values, visibleDays(lane.weeks, lane.elapsedInWeek))
  if (lane.weekly ?? isWeekly(lane.weeks)) return [weeklyScores(recent)]

  return chunk([...recent, ...Array.from({ length: 7 - lane.elapsedInWeek }, () => undefined)], 7)
}

export const HeatmapLane = <M>(h: HtmlBuilder<M>, options: HeatmapLaneProps): Html => {
  const look = options.look
  const big = options.big === true
  const weekly = options.weekly ?? isWeekly(options.weeks)

  return h.div(
    [
      ...sxv(
        h,
        { "--cat": options.hue, "--empty": colors.empty, "--line": colors.line },
        styles.lane,
        look === "crisp" && styles.crispLane,
        look === "calm" && styles.calmLane,
        big && styles.bigLane,
        big && look === "calm" && styles.calmBigLane
      ),
      h.AriaHidden(true)
    ],
    groupsFor(options).map((week) =>
      h.div(
        sx(
          h,
          styles.week,
          weekly && styles.weeklyRow,
          look === "crisp" && styles.crispWeek,
          weekly && look === "crisp" && styles.crispWeeklyRow,
          look === "calm" && styles.calmWeek
        ),
        week.map((value) => cell(h, options, value))
      )
    )
  )
}

const labelEvery: { readonly [weeks: number]: number } = { 4: 1, 12: 2, 26: 4 }

export type HeatmapAxisProps = {
  readonly look: Look
  readonly weekLabels: ReadonlyArray<string>
  readonly weeks: number
}

export const HeatmapAxis = <M>(h: HtmlBuilder<M>, { look, weekLabels, weeks }: HeatmapAxisProps): Html => {
  const labels = weekLabels.slice(weekLabels.length - weeks)
  const every = labelEvery[weeks] ?? 4

  return h.div(
    sx(h, styles.axis, look === "crisp" && styles.crispAxis, look === "calm" && styles.calmAxis),
    labels.map((label, index) =>
      h.div(sx(h, styles.axisLabel), [(labels.length - 1 - index) % every === 0 ? label : ""])
    )
  )
}
