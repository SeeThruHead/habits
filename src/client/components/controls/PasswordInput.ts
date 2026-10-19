import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  input: {
    appearance: "none",
    width: "100%",
    boxSizing: "border-box",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    borderRadius: shape.radiusRow,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "17px",
    fontWeight: 600,
    paddingBlock: "12px",
    paddingInline: "14px",
    outline: "none",
    ":focus": { borderColor: colors.accent }
  }
})

export type PasswordInputProps<M> = {
  readonly label: string
  readonly value: string
  readonly autocomplete: "current-password" | "new-password"
  readonly onChange: (value: string) => M
}

export const PasswordInput = <M>(h: HtmlBuilder<M>, props: PasswordInputProps<M>): Html =>
  h.input([
    ...sx(h, styles.input),
    h.Type("password"),
    h.AriaLabel(props.label),
    h.Autocomplete(props.autocomplete),
    h.Value(props.value),
    h.OnInput(props.onChange)
  ])
