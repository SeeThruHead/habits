import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  chips: { display: "flex", flexWrap: "wrap", gap: "8px" },
  chip: {
    appearance: "none",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    borderRadius: "999px",
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 600,
    paddingBlock: "7px",
    paddingInline: "13px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "7px"
  },
  on: { borderColor: "var(--cat)", backgroundColor: "color-mix(in oklab, var(--cat) 16%, var(--surface))" },
  dot: { width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "var(--cat)" }
})

export type Chip<A> = { readonly value: A; readonly label: string; readonly color: string }

export type ChipsProps<M, A> = {
  readonly label: string
  readonly options: ReadonlyArray<Chip<A>>
  readonly selected: A | undefined
  readonly onChoose: (value: A) => M
}

export const Chips = <M, const A extends string>(h: HtmlBuilder<M>, props: ChipsProps<M, A>): Html =>
  h.div(
    [...sx(h, styles.chips), h.Role("group"), h.AriaLabel(props.label)],
    props.options.map((option) =>
      h.button(
        [
          ...sxv(
            h,
            { "--cat": option.color, "--surface": colors.surface },
            styles.chip,
            option.value === props.selected && styles.on
          ),
          h.Type("button"),
          h.AriaPressed(option.value === props.selected ? "true" : "false"),
          h.OnClick(props.onChoose(option.value))
        ],
        [h.span(sx(h, styles.dot), []), option.label]
      )
    )
  )
