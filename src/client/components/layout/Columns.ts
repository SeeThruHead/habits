import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sxv } from "../../theme/sx.ts"

const styles = stylex.create({
  columns: { display: "grid", gridTemplateColumns: "var(--template)", gap: "var(--gap)", alignItems: "start" }
})

export type ColumnsProps = {
  readonly template: string
  readonly gap?: number
  readonly children: ReadonlyArray<Html>
}

export const Columns = <M>(h: HtmlBuilder<M>, props: ColumnsProps): Html =>
  h.div(sxv(h, { "--template": props.template, "--gap": `${props.gap ?? 24}px` }, styles.columns), props.children)
