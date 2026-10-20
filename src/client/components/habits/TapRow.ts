import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

export const holdMillis = 450

const fill = stylex.keyframes({ "0%": { transform: "scaleX(0)" }, "100%": { transform: "scaleX(1)" } })

const styles = stylex.create({
  card: {
    isolation: "isolate",
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    overflow: "hidden"
  },
  list: { listStyle: "none", margin: 0, padding: 0 },
  calmList: { display: "flex", flexDirection: "column", gap: "10px" },
  row: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    paddingBlock: shape.rowPadY,
    paddingInline: shape.rowPadX,
    cursor: "pointer",
    userSelect: "none",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
    overflow: "hidden",
    outline: "none",
    borderRadius: shape.radiusRow,
    ":focus-visible": { boxShadow: `inset 0 0 0 2px ${colors.accent}` }
  },
  divided: { boxShadow: `inset 0 1px 0 0 ${colors.line}` },
  soft: { borderRadius: 0, backgroundColor: colors.surface },
  calm: { backgroundColor: "color-mix(in oklab, var(--cat) 13%, var(--surface))" },
  calmDone: { backgroundColor: "color-mix(in oklab, var(--cat) 30%, var(--surface))" },
  holdFill: {
    position: "absolute",
    inset: 0,
    transformOrigin: "left center",
    transform: "scaleX(0)",
    backgroundColor: `color-mix(in oklab, ${colors.ink} 9%, transparent)`,
    pointerEvents: "none"
  },
  holding: {
    animationName: fill,
    animationDuration: `${holdMillis}ms`,
    animationTimingFunction: "linear",
    animationFillMode: "forwards"
  },
  text: { flex: 1, minWidth: 0, position: "relative" },
  name: { fontSize: shape.nameSize, fontWeight: shape.nameWeight, lineHeight: 1.25 },
  muted: { color: colors.inkSoft },
  note: { fontSize: "13px", color: colors.inkSoft, marginTop: "2px" },
  value: {
    fontSize: "15px",
    fontWeight: 650,
    color: colors.inkSoft,
    position: "relative",
    fontVariantNumeric: "tabular-nums"
  },
  strong: { color: colors.ink },
  hint: { textAlign: "center", fontSize: "12px", color: colors.inkFaint, marginTop: "18px" }
})

type Children = { readonly children: ReadonlyArray<Html> }

export const TapList = <M>(h: HtmlBuilder<M>, props: Children & { readonly look: Look }): Html => {
  const list = h.ul(sx(h, styles.list, props.look === "calm" && styles.calmList), props.children)

  return props.look === "soft" ? h.div(sx(h, styles.card), [list]) : list
}

export type TapRowProps<M> = {
  readonly id: string
  readonly look: Look
  readonly hue: string
  readonly label: string
  readonly done: boolean
  readonly first: boolean
  readonly holding: boolean
  readonly onPress: (at: number, x: number, y: number) => M
  readonly onMove: (x: number, y: number) => M
  readonly onRelease: M
  readonly onTap: M
  readonly onLeave: M
  readonly onKey: (key: string) => M
  readonly children: ReadonlyArray<Html>
}

const primary =
  <M>(onPress: (at: number, x: number, y: number) => M) =>
  (_pointer: string, button: number, x: number, y: number, at: number) =>
    button === 0 ? Option.some(onPress(at, x, y)) : Option.none()

const moving =
  <M>(holding: boolean, onMove: (x: number, y: number) => M) =>
  (x: number, y: number, pointer: string) =>
    holding || pointer !== "mouse" ? Option.some(onMove(x, y)) : Option.none()

export const TapRow = <M>(h: HtmlBuilder<M>, props: TapRowProps<M>): Html =>
  h.keyed("li")(
    props.id,
    [
      ...sxv(
        h,
        { "--cat": props.hue, "--surface": colors.surface },
        styles.row,
        props.look === "soft" && styles.soft,
        props.look !== "calm" && !props.first && styles.divided,
        props.look === "crisp" && props.first && styles.divided,
        props.look === "calm" && styles.calm,
        props.look === "calm" && props.done && styles.calmDone
      ),
      h.Role("button"),
      h.Tabindex(0),
      h.AriaPressed(props.done ? "true" : "false"),
      h.AriaLabel(props.label),
      h.OnPointerDown(primary(props.onPress)),
      h.OnPointerMove(moving(props.holding, props.onMove)),
      h.OnPointerUp(() => Option.some(props.onRelease)),
      h.OnPointerLeave(() => Option.some(props.onLeave)),
      h.OnClick(props.onTap),
      h.OnKeyDown(props.onKey)
    ],
    [h.div(sx(h, styles.holdFill, props.holding && styles.holding), []), ...props.children]
  )

export const RowText = <M>(h: HtmlBuilder<M>, props: Children): Html => h.div(sx(h, styles.text), props.children)

export const RowName = <M>(h: HtmlBuilder<M>, props: { readonly text: string; readonly muted?: boolean }): Html =>
  h.div(sx(h, styles.name, props.muted === true && styles.muted), [props.text])

export const RowNote = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.div(sx(h, styles.note), [props.text])

export const RowValue = <M>(h: HtmlBuilder<M>, props: { readonly text: string; readonly strong?: boolean }): Html =>
  h.div(sx(h, styles.value, props.strong === true && styles.strong), [props.text])

export const Hint = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.p(sx(h, styles.hint), [props.text])
