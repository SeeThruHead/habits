import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"
import { HeatmapAxis, HeatmapLane } from "./Heatmap.ts"
import type { HeatmapAxisProps, HeatmapLaneProps } from "./Heatmap.ts"

const styles = stylex.create({
  row: {
    display: "grid",
    gridTemplateColumns: "150px minmax(0, 1fr) 44px",
    alignItems: "center",
    gap: "14px",
    paddingBlock: "7px"
  },
  name: { display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: 650, minWidth: 0 },
  dot: { width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "var(--cat)", flexShrink: 0 },
  score: {
    textAlign: "right",
    fontSize: "14px",
    fontWeight: 700,
    color: colors.inkSoft,
    fontVariantNumeric: "tabular-nums"
  }
})

export type LaneRowProps = { readonly name: string; readonly score: string; readonly lane: HeatmapLaneProps }

export const LaneRow = <M>(h: HtmlBuilder<M>, props: LaneRowProps): Html =>
  h.div(sx(h, styles.row), [
    h.span(sxv(h, { "--cat": props.lane.hue }, styles.name), [h.span(sx(h, styles.dot), []), props.name]),
    HeatmapLane(h, props.lane),
    h.span(sx(h, styles.score), [props.score])
  ])

export const LaneAxisRow = <M>(h: HtmlBuilder<M>, props: HeatmapAxisProps): Html =>
  h.div(sx(h, styles.row), [h.span([], []), HeatmapAxis(h, props), h.span([], [])])
