import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  toggle: {
    appearance: "none",
    position: "relative",
    width: "46px",
    height: "28px",
    borderRadius: "999px",
    borderWidth: 0,
    backgroundColor: colors.empty,
    cursor: "pointer",
    flexShrink: 0,
    transition: "background-color 160ms ease"
  },
  on: { backgroundColor: colors.accent },
  knob: {
    position: "absolute",
    top: "3px",
    left: "3px",
    width: "22px",
    height: "22px",
    borderRadius: "999px",
    backgroundColor: "#FFFFFF",
    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.2)",
    transition: "transform 160ms ease"
  },
  knobOn: { transform: "translateX(18px)" }
})

export type ToggleProps<M> = { readonly label: string; readonly on: boolean; readonly onToggle: M }

export const Toggle = <M>(h: HtmlBuilder<M>, props: ToggleProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.toggle, props.on && styles.on),
      h.Type("button"),
      h.Role("switch"),
      h.AriaChecked(props.on),
      h.AriaLabel(props.label),
      h.OnClick(props.onToggle)
    ],
    [h.span(sx(h, styles.knob, props.on && styles.knobOn), [])]
  )
