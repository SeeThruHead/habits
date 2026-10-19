import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  field: { display: "flex", flexDirection: "column", gap: "8px", marginBottom: "18px" },
  label: { fontSize: "13px", fontWeight: 700, color: colors.inkSoft },
  line: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" },
  text: { fontSize: "15px" },
  error: { fontSize: "14px", fontWeight: 650, color: colors.clay, margin: "0 0 14px" }
})

export type FieldProps = { readonly label?: string; readonly children: ReadonlyArray<Html> }

export const Field = <M>(h: HtmlBuilder<M>, props: FieldProps): Html =>
  h.div(sx(h, styles.field), [
    ...(props.label === undefined ? [] : [h.div(sx(h, styles.label), [props.label])]),
    ...props.children
  ])

export type FieldLineProps = { readonly text: string; readonly control: Html }

export const FieldLine = <M>(h: HtmlBuilder<M>, props: FieldLineProps): Html =>
  h.div(sx(h, styles.line), [h.span(sx(h, styles.text), [props.text]), props.control])

export const FieldError = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.p([...sx(h, styles.error), h.Role("alert")], [props.text])
