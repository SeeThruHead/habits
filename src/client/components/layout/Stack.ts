import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sxv } from "../../theme/sx.ts"

const styles = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: "var(--gap)", minWidth: 0 },
  inline: { display: "flex", alignItems: "center", gap: "var(--gap)", minWidth: 0, flexWrap: "wrap" },
  between: { justifyContent: "space-between" }
})

export type StackProps = {
  readonly gap?: number
  readonly direction?: "column" | "row"
  readonly spread?: boolean
  readonly children: ReadonlyArray<Html>
}

export const Stack = <M>(h: HtmlBuilder<M>, props: StackProps): Html =>
  h.div(
    sxv(
      h,
      { "--gap": `${props.gap ?? 12}px` },
      props.direction === "row" ? styles.inline : styles.stack,
      props.spread === true && styles.between
    ),
    props.children
  )
