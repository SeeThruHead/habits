import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  group: {
    display: "inline-flex",
    flexWrap: "wrap",
    gap: "2px",
    padding: "3px",
    borderRadius: shape.radiusControl,
    backgroundColor: colors.empty
  },
  wide: { display: "flex", width: "100%", boxSizing: "border-box", flexWrap: "nowrap" },
  crispGroup: { backgroundColor: "transparent", borderWidth: "1px", borderStyle: "solid", borderColor: colors.line },
  option: {
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.inkSoft,
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    paddingBlock: "5px",
    paddingInline: "11px",
    borderRadius: shape.radiusControl,
    cursor: "pointer",
    whiteSpace: "nowrap",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: "2px",
    outlineColor: colors.accent,
    outlineOffset: "1px"
  },
  wideOption: { flex: 1, paddingBlock: "8px", fontSize: "14px" },
  on: { backgroundColor: colors.raised, color: colors.ink, boxShadow: colors.shadow },
  crispOn: { backgroundColor: colors.ink, color: colors.bg, boxShadow: "none" }
})

export type Choice<A> = { readonly value: A; readonly label: string }

export type SegmentedProps<M, A> = {
  readonly look: Look
  readonly label: string
  readonly wide?: boolean
  readonly options: ReadonlyArray<Choice<A>>
  readonly selected: A
  readonly onChoose: (value: A) => M
}

export const Segmented = <M, const A extends string | number>(h: HtmlBuilder<M>, props: SegmentedProps<M, A>): Html =>
  h.div(
    [
      ...sx(h, styles.group, props.wide === true && styles.wide, props.look === "crisp" && styles.crispGroup),
      h.Role("group"),
      h.AriaLabel(props.label)
    ],
    props.options.map((option) => {
      const on = option.value === props.selected

      return h.button(
        [
          ...sx(
            h,
            styles.option,
            props.wide === true && styles.wideOption,
            on && styles.on,
            on && props.look === "crisp" && styles.crispOn
          ),
          h.Type("button"),
          h.AriaPressed(on ? "true" : "false"),
          h.OnClick(props.onChoose(option.value))
        ],
        [option.label]
      )
    })
  )
