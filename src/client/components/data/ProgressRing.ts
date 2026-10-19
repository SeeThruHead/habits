import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  ring: { position: "relative", width: "var(--size)", height: "var(--size)", flexShrink: 0 },
  svg: { width: "100%", height: "100%", transform: "rotate(-90deg)" },
  track: { stroke: colors.empty, fill: "none" },
  value: { stroke: colors.accent, fill: "none", transition: "stroke-dashoffset 400ms ease" },
  label: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center"
  },
  number: { fontFamily: shape.fontDisplay, fontSize: "var(--number)", fontWeight: shape.displayWeight, lineHeight: 1 },
  caption: { fontSize: "13px", color: colors.inkSoft, marginTop: "4px" }
})

export type ProgressRingProps = {
  readonly share: number
  readonly size: number
  readonly thickness?: number
  readonly number?: string
  readonly caption?: string
}

export const ProgressRing = <M>(h: HtmlBuilder<M>, props: ProgressRingProps): Html => {
  const width = String(props.thickness ?? 7)

  return h.div(sxv(h, { "--size": `${props.size}px`, "--number": `${Math.round(props.size * 0.3)}px` }, styles.ring), [
    h.svg(
      [...sx(h, styles.svg), h.ViewBox("0 0 100 100"), h.AriaHidden(true)],
      [
        h.circle([...sx(h, styles.track), h.Cx("50"), h.Cy("50"), h.R("44"), h.StrokeWidth(width)]),
        h.circle([
          ...sx(h, styles.value),
          h.Cx("50"),
          h.Cy("50"),
          h.R("44"),
          h.StrokeWidth(width),
          h.StrokeLinecap("round"),
          h.PathLength("100"),
          h.StrokeDasharray("100"),
          h.StrokeDashoffset(String(100 - Math.min(1, props.share) * 100))
        ])
      ]
    ),
    ...(props.number === undefined
      ? []
      : [
          h.div(sx(h, styles.label), [
            h.div(sx(h, styles.number), [props.number]),
            ...(props.caption === undefined ? [] : [h.div(sx(h, styles.caption), [props.caption])])
          ])
        ])
  ])
}
