import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  block: { paddingBlock: "8px" },
  nested: { paddingLeft: "22px" },
  head: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginBottom: "6px",
    width: "100%",
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    padding: 0,
    color: "inherit",
    fontFamily: "inherit",
    letterSpacing: "inherit",
    textAlign: "left",
    cursor: "pointer",
    fontSize: "15px",
    fontWeight: 650
  },
  quiet: { fontSize: "14px", fontWeight: 500, color: colors.inkSoft, cursor: "default" },
  chevron: {
    width: "14px",
    height: "14px",
    flexShrink: 0,
    stroke: colors.inkSoft,
    fill: "none",
    transition: "transform 160ms ease"
  },
  open: { transform: "rotate(90deg)" },
  divider: { height: "1px", backgroundColor: colors.line, marginBlock: "10px" }
})

type Children = { readonly children: ReadonlyArray<Html> }

export const LaneBlock = <M>(h: HtmlBuilder<M>, props: Children & { readonly nested?: boolean }): Html =>
  h.div(sx(h, styles.block, props.nested === true && styles.nested), props.children)

export const LaneHeading = <M>(h: HtmlBuilder<M>, props: Children & { readonly quiet?: boolean }): Html =>
  h.div(sx(h, styles.head, props.quiet === true && styles.quiet), props.children)

export const Disclosure = <M>(
  h: HtmlBuilder<M>,
  props: Children & { readonly open: boolean; readonly onToggle: M }
): Html =>
  h.button(
    [...sx(h, styles.head), h.Type("button"), h.AriaExpanded(props.open), h.OnClick(props.onToggle)],
    [
      h.svg(
        [...sx(h, styles.chevron, props.open && styles.open), h.ViewBox("0 0 16 16"), h.AriaHidden(true)],
        [
          h.path([
            h.D("M6 3.5l4.5 4.5L6 12.5"),
            h.StrokeWidth("2"),
            h.StrokeLinecap("round"),
            h.StrokeLinejoin("round")
          ])
        ]
      ),
      ...props.children
    ]
  )

export const Divider = <M>(h: HtmlBuilder<M>): Html => h.div(sx(h, styles.divider), [])
