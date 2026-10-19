import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  item: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 600,
    textAlign: "left",
    paddingBlock: "6px",
    paddingInline: "6px",
    cursor: "pointer",
    ":hover": { backgroundColor: colors.empty }
  },
  box: {
    width: "20px",
    height: "20px",
    borderRadius: "999px",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "var(--cat)",
    boxSizing: "border-box",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  },
  boxOn: { backgroundColor: "var(--cat)" },
  check: { width: "12px", height: "12px", stroke: colors.accentInk, fill: "none" },
  label: { flex: 1, minWidth: 0 },
  labelOn: { color: colors.inkSoft }
})

export type CheckItemProps<M> = {
  readonly hue: string
  readonly label: string
  readonly done: boolean
  readonly onToggle: M
}

export const CheckItem = <M>(h: HtmlBuilder<M>, props: CheckItemProps<M>): Html =>
  h.button(
    [
      ...sxv(h, { "--cat": props.hue }, styles.item),
      h.Type("button"),
      h.Role("checkbox"),
      h.AriaChecked(props.done),
      h.OnClick(props.onToggle)
    ],
    [
      h.span(
        sx(h, styles.box, props.done && styles.boxOn),
        props.done
          ? [
              h.svg(
                [...sx(h, styles.check), h.ViewBox("0 0 24 24"), h.AriaHidden(true)],
                [
                  h.path([
                    h.D("M5 12.5l4.5 4.5L19 7.5"),
                    h.StrokeWidth("3.5"),
                    h.StrokeLinecap("round"),
                    h.StrokeLinejoin("round")
                  ])
                ]
              )
            ]
          : []
      ),
      h.span(sx(h, styles.label, props.done && styles.labelOn), [props.label])
    ]
  )
