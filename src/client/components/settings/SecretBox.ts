import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  box: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "14px",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line
  },
  label: { fontSize: "13px", fontWeight: 700, color: colors.inkSoft },
  secret: {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: "13px",
    wordBreak: "break-all",
    userSelect: "all",
    color: colors.ink
  }
})

export type SecretBoxProps = { readonly label: string; readonly lines: ReadonlyArray<string> }

export const SecretBox = <M>(h: HtmlBuilder<M>, props: SecretBoxProps): Html =>
  h.div(
    [...sx(h, styles.box), h.Role("status")],
    [h.div(sx(h, styles.label), [props.label]), ...props.lines.map((line) => h.code(sx(h, styles.secret), [line]))]
  )
