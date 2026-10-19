import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  sheet: {
    position: "absolute",
    inset: 0,
    backgroundColor: colors.bg,
    paddingBlock: "20px 32px",
    paddingInline: "18px",
    overflowY: "auto",
    zIndex: 2
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    padding: "22px",
    position: "sticky",
    top: "24px"
  }
})

export type SheetProps = { readonly placement: "cover" | "side"; readonly children: ReadonlyArray<Html> }

export const Sheet = <M>(h: HtmlBuilder<M>, props: SheetProps): Html =>
  h.div([...sx(h, props.placement === "cover" ? styles.sheet : styles.panel), h.Role("dialog")], props.children)
