import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"
import { Button } from "../controls/Button.ts"

const styles = stylex.create({
  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
    textAlign: "center",
    paddingBlock: "48px",
    paddingInline: "24px"
  },
  title: { fontFamily: shape.fontDisplay, fontSize: "20px", fontWeight: shape.displayWeight, margin: 0 },
  text: { fontSize: "15px", color: colors.inkSoft, margin: 0, maxWidth: "32ch" }
})

export type EmptyStateProps<M> = {
  readonly title: string
  readonly text: string
  readonly action?: { readonly label: string; readonly onPress: M }
}

export const EmptyState = <M>(h: HtmlBuilder<M>, props: EmptyStateProps<M>): Html =>
  h.div(sx(h, styles.empty), [
    h.h2(sx(h, styles.title), [props.title]),
    h.p(sx(h, styles.text), [props.text]),
    ...(props.action === undefined ? [] : [Button(h, { label: props.action.label, onPress: props.action.onPress })])
  ])
