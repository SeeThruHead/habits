import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  link: {
    display: "block",
    textAlign: "center",
    backgroundColor: colors.accent,
    color: colors.accentInk,
    borderRadius: shape.radiusControl,
    padding: "12px 20px",
    textDecoration: "none",
    fontWeight: 700
  }
})

export const LoginLink = <M>(h: HtmlBuilder<M>): Html =>
  h.a([h.Href("/auth/oidc/login"), ...sx(h, styles.link)], ["Sign in with Pocket ID"])
