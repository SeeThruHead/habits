import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  svg: { display: "block", width: "100%", height: "var(--height)", overflow: "visible" },
  area: { fill: "color-mix(in oklab, var(--cat) 18%, transparent)", stroke: "none" },
  stroke: { fill: "none", stroke: "var(--cat)", strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" },
  bars: { display: "flex", alignItems: "flex-end", gap: "3px", height: "var(--height)", position: "relative" },
  bar: {
    flex: 1,
    height: "var(--pct)",
    minHeight: "2px",
    borderRadius: "3px 3px 1px 1px",
    backgroundColor: "color-mix(in oklab, var(--cat) var(--mix), var(--empty))"
  },
  goal: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: "var(--goal)",
    borderTopWidth: "1px",
    borderTopStyle: "dashed",
    borderTopColor: colors.inkFaint,
    pointerEvents: "none"
  }
})

const point = (values: ReadonlyArray<number>, index: number, value: number): string => {
  const x = values.length < 2 ? 0 : (index / (values.length - 1)) * 100
  const y = 100 - Math.min(1, Math.max(0, value)) * 100

  return `${x.toFixed(2)},${y.toFixed(2)}`
}

export type TrendChartProps = { readonly hue: string; readonly values: ReadonlyArray<number>; readonly height: number }

export const TrendChart = <M>(h: HtmlBuilder<M>, { hue, values, height }: TrendChartProps): Html => {
  const points = values.map((value, index) => point(values, index, value))
  const line = `M${points.join(" L")}`

  return h.svg(
    [
      ...sxv(h, { "--cat": hue, "--height": `${height}px` }, styles.svg),
      h.ViewBox("0 0 100 100"),
      h.PreserveAspectRatio("none"),
      h.AriaHidden(true)
    ],
    [
      h.path([...sx(h, styles.area), h.D(`${line} L100,100 L0,100 Z`)]),
      h.path([...sx(h, styles.stroke), h.D(line), h.VectorEffect("non-scaling-stroke")])
    ]
  )
}

export type BarChartProps = {
  readonly hue: string
  readonly values: ReadonlyArray<number>
  readonly max: number
  readonly height: number
  readonly goal?: number
}

export const BarChart = <M>(h: HtmlBuilder<M>, { hue, values, max, height, goal }: BarChartProps): Html =>
  h.div(
    [...sxv(h, { "--cat": hue, "--height": `${height}px`, "--empty": colors.empty }, styles.bars), h.AriaHidden(true)],
    [
      ...values.map((value) => {
        const share = max === 0 ? 0 : Math.min(1, value / max)
        const met = goal !== undefined && value >= goal

        return h.div(
          sxv(h, { "--pct": `${share * 100}%`, "--mix": met || goal === undefined ? "100%" : "55%" }, styles.bar),
          []
        )
      }),
      ...(goal === undefined ? [] : [h.div(sxv(h, { "--goal": `${(goal / max) * 100}%` }, styles.goal), [])])
    ]
  )
