import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  swatches: { display: "flex", flexWrap: "wrap", gap: "10px" },
  swatch: {
    appearance: "none",
    width: "30px",
    height: "30px",
    borderRadius: "999px",
    borderWidth: 0,
    backgroundColor: "var(--swatch)",
    cursor: "pointer"
  },
  on: { boxShadow: `0 0 0 3px ${colors.bg}, 0 0 0 5px var(--swatch)` }
})

export type Swatch<A> = { readonly value: A; readonly label: string; readonly color: string }

export type SwatchesProps<M, A> = {
  readonly label: string
  readonly options: ReadonlyArray<Swatch<A>>
  readonly selected: A
  readonly onChoose: (value: A) => M
}

export const Swatches = <M, const A extends string>(h: HtmlBuilder<M>, props: SwatchesProps<M, A>): Html =>
  h.div(
    [...sx(h, styles.swatches), h.Role("group"), h.AriaLabel(props.label)],
    props.options.map((option) =>
      h.button(
        [
          ...sxv(h, { "--swatch": option.color }, styles.swatch, option.value === props.selected && styles.on),
          h.Type("button"),
          h.AriaLabel(option.label),
          h.Title(option.label),
          h.AriaPressed(option.value === props.selected ? "true" : "false"),
          h.OnClick(props.onChoose(option.value))
        ],
        []
      )
    )
  )
