import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  button: {
    appearance: "none",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: colors.accent,
    color: colors.accentInk,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 700,
    paddingBlock: "9px",
    paddingInline: "16px",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },
  quiet: { backgroundColor: colors.empty, color: colors.ink },
  danger: { backgroundColor: "transparent", color: colors.clay, paddingInline: "4px" }
})

export type ButtonProps<M> = {
  readonly label: string
  readonly onPress: M
  readonly tone?: "primary" | "quiet" | "danger"
  readonly submit?: boolean
}

export const Button = <M>(h: HtmlBuilder<M>, props: ButtonProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.button, props.tone === "quiet" && styles.quiet, props.tone === "danger" && styles.danger),
      ...(props.submit === true ? [h.Type("submit")] : [h.Type("button"), h.OnClick(props.onPress)])
    ],
    [props.label]
  )
