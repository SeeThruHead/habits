import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  section: { marginBottom: "18px" },
  title: {
    fontSize: "12px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: colors.inkSoft,
    marginBlock: "0 8px",
    marginInline: "4px"
  },
  crispTitle: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    marginInline: 0,
    marginBlock: "14px 0",
    paddingBottom: "6px"
  },
  calmTitle: {
    fontFamily: shape.fontDisplay,
    textTransform: "none",
    letterSpacing: 0,
    fontSize: "16px",
    fontWeight: 500,
    marginInline: "6px",
    marginBottom: "10px"
  },
  spaced: { marginTop: "22px" }
})

export type SectionProps = {
  readonly look: Look
  readonly title: string
  readonly spaced?: boolean
  readonly children: ReadonlyArray<Html>
}

export const Section = <M>(h: HtmlBuilder<M>, props: SectionProps): Html =>
  h.section(sx(h, styles.section), [
    h.h2(
      sx(
        h,
        styles.title,
        props.spaced === true && styles.spaced,
        props.look === "crisp" && styles.crispTitle,
        props.look === "calm" && styles.calmTitle
      ),
      [props.title]
    ),
    ...props.children
  ])
