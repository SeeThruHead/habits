import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  page: {
    minHeight: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    paddingBlock: "32px",
    paddingInline: "20px",
    boxSizing: "border-box",
    backgroundColor: colors.bg
  },
  panel: { width: "100%", maxWidth: "380px" },
  brand: { fontFamily: shape.fontDisplay, fontSize: "34px", fontWeight: shape.displayWeight, margin: "0 0 24px" }
})

export type CenteredProps = { readonly title: string; readonly children: ReadonlyArray<Html> }

export const Centered = <M>(h: HtmlBuilder<M>, props: CenteredProps): Html =>
  h.main(sx(h, styles.page), [
    h.div(sx(h, styles.panel), [h.h1(sx(h, styles.brand), [props.title]), ...props.children])
  ])
