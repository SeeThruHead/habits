import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sxv } from "../../theme/sx.ts"

const styles = stylex.create({ narrow: { maxWidth: "var(--width)", marginInline: "auto" } })

export type NarrowProps = { readonly width?: number; readonly children: ReadonlyArray<Html> }

export const Narrow = <M>(h: HtmlBuilder<M>, props: NarrowProps): Html =>
  h.div(sxv(h, { "--width": `${props.width ?? 560}px` }, styles.narrow), props.children)
