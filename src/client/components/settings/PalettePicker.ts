import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { appearanceThemes } from "../../theme/themes.ts"
import type { Appearance } from "../../theme/themes.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: "10px" },
  option: {
    appearance: "none",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: "16px",
    padding: "4px",
    backgroundColor: "transparent",
    cursor: "pointer",
    fontFamily: "inherit",
    color: colors.ink
  },
  on: { borderColor: colors.accent },
  preview: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    borderRadius: "11px",
    padding: "9px",
    backgroundColor: colors.bg,
    boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.06)"
  },
  dots: { display: "flex", gap: "4px" },
  dot: { width: "12px", height: "12px", borderRadius: "999px" },
  bar: { height: "6px", borderRadius: "999px", backgroundColor: colors.accent, width: "70%" },
  line: { height: "6px", borderRadius: "999px", backgroundColor: colors.empty },
  name: { fontSize: "13px", fontWeight: 650, marginTop: "6px", textAlign: "center" },
  sage: { backgroundColor: colors.sage },
  clay: { backgroundColor: colors.clay },
  sky: { backgroundColor: colors.sky },
  plum: { backgroundColor: colors.plum }
})

export const PaletteGrid = <M>(h: HtmlBuilder<M>, props: { readonly children: ReadonlyArray<Html> }): Html =>
  h.div([...sx(h, styles.grid), h.Role("group"), h.AriaLabel("Palette")], props.children)

export type PaletteOptionProps<M> = {
  readonly preview: Appearance
  readonly label: string
  readonly selected: boolean
  readonly onChoose: M
}

export const PaletteOption = <M>(h: HtmlBuilder<M>, props: PaletteOptionProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.option, props.selected && styles.on),
      h.Type("button"),
      h.AriaPressed(props.selected ? "true" : "false"),
      h.AriaLabel(`${props.label} palette`),
      h.OnClick(props.onChoose)
    ],
    [
      h.div(sx(h, ...appearanceThemes(props.preview), styles.preview), [
        h.div(sx(h, styles.dots), [
          h.span(sx(h, styles.dot, styles.sage), []),
          h.span(sx(h, styles.dot, styles.clay), []),
          h.span(sx(h, styles.dot, styles.sky), []),
          h.span(sx(h, styles.dot, styles.plum), [])
        ]),
        h.div(sx(h, styles.bar), []),
        h.div(sx(h, styles.line), [])
      ]),
      h.div(sx(h, styles.name), [props.label])
    ]
  )
