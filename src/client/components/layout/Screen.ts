import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  screen: {
    position: "relative",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody,
    letterSpacing: shape.tracking,
    minHeight: "100%",
    paddingBlock: "20px 28px",
    paddingInline: "18px",
    boxSizing: "border-box",
    WebkitFontSmoothing: "antialiased"
  },
  roomy: { paddingInline: "20px" }
})

export type ScreenProps = { readonly roomy?: boolean; readonly children: ReadonlyArray<Html> }

export const Screen = <M>(h: HtmlBuilder<M>, props: ScreenProps): Html =>
  h.div(sx(h, styles.screen, props.roomy === true && styles.roomy), props.children)
