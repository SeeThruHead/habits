import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  stat: { display: "flex", flexDirection: "column", gap: "2px" },
  value: { fontSize: "22px", fontWeight: 750, fontVariantNumeric: "tabular-nums" },
  label: { fontSize: "13px", color: colors.inkSoft },
  up: { color: colors.accent },
  down: { color: colors.clay },
  row: { display: "flex", alignItems: "flex-end", gap: "28px", marginBottom: "16px", flexWrap: "wrap" },
  big: { fontFamily: shape.fontDisplay, fontSize: "64px", fontWeight: shape.displayWeight, lineHeight: 1 },
  phoneBig: { fontSize: "56px" },
  crispBig: { fontSize: "40px", letterSpacing: "-0.03em" },
  headline: { display: "flex", alignItems: "baseline", gap: "10px", marginBottom: "14px" },
  caption: { fontSize: "14px", color: colors.inkSoft }
})

export type StatProps = { readonly value: string; readonly label: string; readonly tone?: "up" | "down" | "plain" }

export const Stat = <M>(h: HtmlBuilder<M>, props: StatProps): Html =>
  h.div(sx(h, styles.stat), [
    h.span(sx(h, styles.value, props.tone === "up" && styles.up, props.tone === "down" && styles.down), [props.value]),
    h.span(sx(h, styles.label), [props.label])
  ])

export type StatRowProps = { readonly children: ReadonlyArray<Html> }

export const StatRow = <M>(h: HtmlBuilder<M>, props: StatRowProps): Html => h.div(sx(h, styles.row), props.children)

export type BigNumberProps = { readonly look: Look; readonly value: string; readonly size?: "phone" | "desk" }

export const BigNumber = <M>(h: HtmlBuilder<M>, props: BigNumberProps): Html =>
  h.span(sx(h, styles.big, props.size === "phone" && styles.phoneBig, props.look === "crisp" && styles.crispBig), [
    props.value
  ])

export const Headline = <M>(h: HtmlBuilder<M>, props: { readonly children: ReadonlyArray<Html> }): Html =>
  h.div(sx(h, styles.headline), props.children)

export const Caption = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.span(sx(h, styles.caption), [props.text])
