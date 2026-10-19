import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const pop = stylex.keyframes({
  "0%": { transform: "scale(0.6)" },
  "60%": { transform: "scale(1.12)" },
  "100%": { transform: "scale(1)" }
})

const styles = stylex.create({
  mark: {
    position: "relative",
    flexShrink: 0,
    width: "30px",
    height: "30px",
    borderRadius: shape.radiusMark,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box"
  },
  crisp: { width: "20px", height: "20px" },
  calm: { width: "34px", height: "34px" },
  open: { borderWidth: "2px", borderStyle: "solid", borderColor: "color-mix(in oklab, var(--cat) 55%, var(--line))" },
  crispOpen: { borderWidth: "1.5px", borderColor: colors.inkFaint },
  calmOpen: { borderWidth: 0, backgroundColor: "color-mix(in oklab, var(--cat) 30%, var(--surface))" },
  done: { backgroundColor: "var(--cat)", borderWidth: 0, animationName: pop, animationDuration: "260ms" },
  crispDone: { backgroundColor: colors.accent },
  check: { width: "60%", height: "60%", stroke: colors.accentInk, fill: "none" },
  crispCheck: { width: "70%", height: "70%" },
  svg: { position: "absolute", inset: 0, width: "100%", height: "100%", transform: "rotate(-90deg)" },
  track: { stroke: "color-mix(in oklab, var(--cat) 22%, var(--empty))", fill: "none" },
  value: { stroke: "var(--cat)", fill: "none", transition: "stroke-dashoffset 300ms ease" },
  count: { fontSize: "11px", fontWeight: 800, color: colors.ink, position: "relative" },
  slip: { borderWidth: "2px", borderStyle: "dashed", borderColor: colors.inkFaint },
  slipped: { backgroundColor: colors.clay, borderWidth: 0 },
  slipText: { fontSize: "12px", fontWeight: 800, color: colors.accentInk }
})

const sized = (look: Look) => [styles.mark, look === "crisp" && styles.crisp, look === "calm" && styles.calm] as const

export const CheckMark = <M>(h: HtmlBuilder<M>, props: { readonly look: Look; readonly done: boolean }): Html =>
  h.div(
    sx(
      h,
      ...sized(props.look),
      !props.done && styles.open,
      !props.done && props.look === "crisp" && styles.crispOpen,
      !props.done && props.look === "calm" && styles.calmOpen,
      props.done && styles.done,
      props.done && props.look === "crisp" && styles.crispDone
    ),
    props.done
      ? [
          h.svg(
            [
              ...sx(h, styles.check, props.look === "crisp" && styles.crispCheck),
              h.ViewBox("0 0 24 24"),
              h.AriaHidden(true)
            ],
            [
              h.path([
                h.D("M5 12.5l4.5 4.5L19 7.5"),
                h.StrokeWidth("3"),
                h.StrokeLinecap("round"),
                h.StrokeLinejoin("round")
              ])
            ]
          )
        ]
      : []
  )

export const ProgressMark = <M>(
  h: HtmlBuilder<M>,
  props: { readonly look: Look; readonly share: number; readonly count?: string }
): Html =>
  h.div(sx(h, styles.mark, props.look === "calm" && styles.calm), [
    h.svg(
      [...sx(h, styles.svg), h.ViewBox("0 0 36 36"), h.AriaHidden(true)],
      [
        h.circle([...sx(h, styles.track), h.Cx("18"), h.Cy("18"), h.R("15"), h.StrokeWidth("4")]),
        h.circle([
          ...sx(h, styles.value),
          h.Cx("18"),
          h.Cy("18"),
          h.R("15"),
          h.StrokeWidth("4"),
          h.StrokeLinecap("round"),
          h.PathLength("100"),
          h.StrokeDasharray("100"),
          h.StrokeDashoffset(String(100 - Math.min(1, props.share) * 100))
        ])
      ]
    ),
    ...(props.count === undefined ? [] : [h.span(sx(h, styles.count), [props.count])])
  ])

export const SlipMark = <M>(h: HtmlBuilder<M>, props: { readonly look: Look; readonly slips: number }): Html =>
  h.div(
    sx(h, ...sized(props.look), props.slips === 0 && styles.slip, props.slips > 0 && styles.slipped),
    props.slips > 0 ? [h.span(sx(h, styles.slipText), [String(props.slips)])] : []
  )
