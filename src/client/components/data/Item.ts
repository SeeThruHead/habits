import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  list: { display: "flex", flexDirection: "column", gap: "12px" },
  block: { display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 },
  item: { display: "flex", alignItems: "center", gap: "10px", minWidth: 0 },
  dot: { width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "var(--cat)", flexShrink: 0 },
  hollow: {
    backgroundColor: "transparent",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "var(--cat)",
    boxSizing: "border-box"
  },
  label: {
    flex: 1,
    minWidth: 0,
    fontSize: "15px",
    fontWeight: 600,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis"
  },
  value: { fontSize: "15px", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: colors.inkSoft },
  warn: { color: colors.clay },
  detail: { fontSize: "13px", color: colors.inkSoft, margin: 0 }
})

type Children = { readonly children: ReadonlyArray<Html> }

export const List = <M>(h: HtmlBuilder<M>, props: Children): Html => h.div(sx(h, styles.list), props.children)

export const ItemBlock = <M>(h: HtmlBuilder<M>, props: Children): Html => h.div(sx(h, styles.block), props.children)

export const Item = <M>(h: HtmlBuilder<M>, props: Children): Html => h.div(sx(h, styles.item), props.children)

export const Dot = <M>(h: HtmlBuilder<M>, props: { readonly hue: string; readonly hollow?: boolean }): Html =>
  h.span(sxv(h, { "--cat": props.hue }, styles.dot, props.hollow === true && styles.hollow), [])

export const Label = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.span(sx(h, styles.label), [props.text])

export const Value = <M>(h: HtmlBuilder<M>, props: { readonly text: string; readonly warn?: boolean }): Html =>
  h.span(sx(h, styles.value, props.warn === true && styles.warn), [props.text])

export const Detail = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.p(sx(h, styles.detail), [props.text])
