import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { appearanceThemes } from "../../theme/themes.ts"
import type { Appearance } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  root: {
    height: "100%",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody,
    letterSpacing: shape.tracking,
    WebkitFontSmoothing: "antialiased"
  }
})

export type ThemedProps = { readonly appearance: Appearance; readonly children: ReadonlyArray<Html> }

export const Themed = <M>(h: HtmlBuilder<M>, props: ThemedProps): Html =>
  h.div(sx(h, ...appearanceThemes(props.appearance), styles.root), props.children)
