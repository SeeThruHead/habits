import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  row: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    letterSpacing: "inherit",
    textAlign: "left",
    paddingBlock: "13px",
    paddingInline: "16px",
    cursor: "pointer"
  },
  divided: { borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: colors.line },
  chevron: { color: colors.inkFaint, fontSize: "18px" }
})

export type HabitListRowProps<M> = {
  readonly first: boolean
  readonly onOpen: M
  readonly children: ReadonlyArray<Html>
}

export const HabitListRow = <M>(h: HtmlBuilder<M>, props: HabitListRowProps<M>): Html =>
  h.button(
    [...sx(h, styles.row, !props.first && styles.divided), h.Type("button"), h.OnClick(props.onOpen)],
    [...props.children, h.span([...sx(h, styles.chevron), h.AriaHidden(true)], ["›"])]
  )
