import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"

const styles = stylex.create({ form: { display: "flex", flexDirection: "column" } })

export type FormProps<M> = { readonly label: string; readonly onSubmit: M; readonly children: ReadonlyArray<Html> }

export const Form = <M>(h: HtmlBuilder<M>, props: FormProps<M>): Html =>
  h.form(
    [...sx(h, styles.form), h.AriaLabel(props.label), h.Novalidate(true), h.OnSubmit(props.onSubmit)],
    props.children
  )
