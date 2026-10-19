import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    overflow: "hidden"
  },
  crisp: { boxShadow: "none", borderWidth: "1px", borderStyle: "solid", borderColor: colors.line, borderRadius: "8px" },
  padded: { padding: "16px" },
  calmPadded: { padding: "20px" }
})

export type CardProps = { readonly look: Look; readonly padded?: boolean; readonly children: ReadonlyArray<Html> }

export const Card = <M>(h: HtmlBuilder<M>, props: CardProps): Html =>
  h.div(
    sx(
      h,
      styles.card,
      props.look === "crisp" && styles.crisp,
      props.padded === true && styles.padded,
      props.padded === true && props.look === "calm" && styles.calmPadded
    ),
    props.children
  )
