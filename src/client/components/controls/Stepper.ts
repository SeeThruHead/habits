import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  stepper: { display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0 },
  step: {
    appearance: "none",
    width: "30px",
    height: "30px",
    borderRadius: shape.radiusControl,
    borderWidth: 0,
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "17px",
    fontWeight: 700,
    cursor: "pointer",
    lineHeight: 1
  },
  value: {
    minWidth: "64px",
    textAlign: "center",
    fontWeight: 700,
    fontSize: "15px",
    fontVariantNumeric: "tabular-nums"
  }
})

export type StepperProps<M> = {
  readonly label: string
  readonly value: string
  readonly onLess: M
  readonly onMore: M
}

export const Stepper = <M>(h: HtmlBuilder<M>, props: StepperProps<M>): Html =>
  h.div(
    [...sx(h, styles.stepper), h.Role("group"), h.AriaLabel(props.label)],
    [
      h.button(
        [...sx(h, styles.step), h.Type("button"), h.AriaLabel(`Less ${props.label}`), h.OnClick(props.onLess)],
        ["−"]
      ),
      h.span([...sx(h, styles.value), h.AriaLive("polite")], [props.value]),
      h.button(
        [...sx(h, styles.step), h.Type("button"), h.AriaLabel(`More ${props.label}`), h.OnClick(props.onMore)],
        ["+"]
      )
    ]
  )
