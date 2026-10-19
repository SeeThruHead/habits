import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"
import { ProgressRing } from "../data/ProgressRing.ts"

const styles = stylex.create({
  header: { display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "18px" },
  weekday: { fontSize: "14px", fontWeight: 600, color: colors.inkSoft, margin: 0 },
  date: {
    fontFamily: shape.fontDisplay,
    fontSize: "30px",
    fontWeight: shape.displayWeight,
    margin: 0,
    lineHeight: 1.1
  },
  pill: {
    backgroundColor: colors.raised,
    boxShadow: colors.shadow,
    borderRadius: "999px",
    paddingBlock: "6px",
    paddingInline: "12px",
    fontSize: "14px",
    fontWeight: 700
  },
  bar: {
    height: "8px",
    borderRadius: "999px",
    backgroundColor: colors.empty,
    overflow: "hidden",
    marginBottom: "22px"
  },
  barFill: {
    height: "100%",
    borderRadius: "999px",
    backgroundColor: colors.accent,
    width: "var(--pct)",
    transition: "width 300ms ease"
  },
  line: { display: "flex", alignItems: "baseline", justifyContent: "space-between", paddingBottom: "10px" },
  lineDate: { fontSize: "20px", fontWeight: 650, margin: 0, letterSpacing: "-0.02em" },
  lineCount: { fontSize: "13px", color: colors.inkSoft, fontWeight: 500 },
  thinBar: { height: "2px", backgroundColor: colors.line, marginBottom: "8px" },
  thinFill: { height: "100%", backgroundColor: colors.accent, width: "var(--pct)", transition: "width 200ms ease" },
  centered: { display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", marginBlock: "8px 26px" },
  centeredDate: { fontFamily: shape.fontDisplay, fontSize: "20px", fontWeight: 500, margin: 0, color: colors.inkSoft }
})

export type DayHeaderProps = {
  readonly weekday: string
  readonly date: string
  readonly done: number
  readonly due: number
}

const pct = (props: DayHeaderProps) => `${props.due === 0 ? 0 : Math.round((props.done / props.due) * 100)}%`

export const DayHeaderSoft = <M>(h: HtmlBuilder<M>, props: DayHeaderProps): Html =>
  h.div(
    [],
    [
      h.header(sx(h, styles.header), [
        h.div([], [h.p(sx(h, styles.weekday), [props.weekday]), h.h1(sx(h, styles.date), [props.date])]),
        h.div(sx(h, styles.pill), [`${props.done} of ${props.due}`])
      ]),
      h.div(sx(h, styles.bar), [h.div(sxv(h, { "--pct": pct(props) }, styles.barFill), [])])
    ]
  )

export const DayHeaderCrisp = <M>(h: HtmlBuilder<M>, props: DayHeaderProps): Html =>
  h.div(
    [],
    [
      h.header(sx(h, styles.line), [
        h.h1(sx(h, styles.lineDate), [`${props.weekday}, ${props.date}`]),
        h.span(sx(h, styles.lineCount), [`${props.done}/${props.due} done`])
      ]),
      h.div(sx(h, styles.thinBar), [h.div(sxv(h, { "--pct": pct(props) }, styles.thinFill), [])])
    ]
  )

export const DayHeaderCalm = <M>(h: HtmlBuilder<M>, props: DayHeaderProps): Html =>
  h.header(sx(h, styles.centered), [
    h.p(sx(h, styles.centeredDate), [`${props.weekday}, ${props.date}`]),
    ProgressRing(h, {
      share: props.due === 0 ? 0 : props.done / props.due,
      size: 164,
      number: String(props.done),
      caption: `of ${props.due} today`
    })
  ])
