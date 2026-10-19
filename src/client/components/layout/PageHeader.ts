import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  header: { display: "flex", alignItems: "center", gap: "16px", marginBottom: "18px", flexWrap: "wrap" },
  title: {
    fontFamily: shape.fontDisplay,
    fontSize: "30px",
    fontWeight: shape.displayWeight,
    margin: 0,
    lineHeight: 1.1
  },
  crispTitle: { fontSize: "20px", letterSpacing: "-0.02em" },
  text: { flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: "14px", flexWrap: "wrap" },
  subtitle: { fontSize: "15px", color: colors.inkSoft },
  actions: { display: "flex", alignItems: "center", gap: "10px" }
})

export type PageHeaderProps = {
  readonly look: Look
  readonly title: string
  readonly subtitle?: string
  readonly actions?: ReadonlyArray<Html>
}

export const PageHeader = <M>(h: HtmlBuilder<M>, props: PageHeaderProps): Html =>
  h.header(sx(h, styles.header), [
    h.div(sx(h, styles.text), [
      h.h1(sx(h, styles.title, props.look === "crisp" && styles.crispTitle), [props.title]),
      ...(props.subtitle === undefined ? [] : [h.span(sx(h, styles.subtitle), [props.subtitle])])
    ]),
    h.div(sx(h, styles.actions), props.actions ?? [])
  ])
