import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  notice: {
    position: "fixed",
    insetInline: "16px",
    bottom: "88px",
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    gap: "12px",
    maxWidth: "520px",
    marginInline: "auto",
    paddingBlock: "12px",
    paddingInline: "16px",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.ink,
    color: colors.bg,
    boxShadow: colors.shadow,
    fontSize: "14px",
    fontWeight: 600
  },
  text: { flex: 1 },
  close: {
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 750,
    cursor: "pointer"
  }
})

export type NoticeProps<M> = { readonly text: string; readonly onDismiss: M }

export const Notice = <M>(h: HtmlBuilder<M>, props: NoticeProps<M>): Html =>
  h.div(
    [...sx(h, styles.notice), h.Role("alert")],
    [
      h.span(sx(h, styles.text), [props.text]),
      h.button([...sx(h, styles.close), h.Type("button"), h.OnClick(props.onDismiss)], ["Dismiss"])
    ]
  )
