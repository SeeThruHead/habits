import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  shell: { display: "grid", gridTemplateColumns: "232px minmax(0, 1fr)", height: "100%" },
  side: {
    backgroundColor: colors.surface,
    borderRightWidth: "1px",
    borderRightStyle: "solid",
    borderRightColor: colors.line,
    paddingBlock: "26px",
    paddingInline: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "22px",
    overflowY: "auto"
  },
  brand: { fontFamily: shape.fontDisplay, fontSize: "22px", fontWeight: shape.displayWeight, paddingInline: "10px" },
  group: { display: "flex", flexDirection: "column", gap: "2px" },
  groupTitle: {
    fontSize: "11px",
    fontWeight: 750,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: colors.inkFaint,
    paddingInline: "10px",
    marginBottom: "6px"
  },
  item: {
    appearance: "none",
    textAlign: "left",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: "transparent",
    color: colors.inkSoft,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 600,
    paddingBlock: "8px",
    paddingInline: "12px",
    cursor: "pointer",
    ":hover": { backgroundColor: colors.empty }
  },
  itemOn: { backgroundColor: "color-mix(in oklab, var(--accent) 14%, transparent)", color: colors.ink },
  main: {
    paddingBlock: "28px 48px",
    paddingInline: "36px",
    minWidth: 0,
    overflowY: "auto",
    overscrollBehavior: "contain"
  }
})

export type NavItem<A> = { readonly value: A; readonly label: string }

export type NavGroup<A> = { readonly title: string; readonly items: ReadonlyArray<NavItem<A>> }

export type DeskShellProps<M, A> = {
  readonly brand: string
  readonly groups: ReadonlyArray<NavGroup<A>>
  readonly active: A
  readonly onChoose: (value: A) => M
  readonly children: ReadonlyArray<Html>
}

export const DeskShell = <M, const A extends string>(h: HtmlBuilder<M>, props: DeskShellProps<M, A>): Html =>
  h.div(sx(h, styles.shell), [
    h.nav(sx(h, styles.side), [
      h.div(sx(h, styles.brand), [props.brand]),
      ...props.groups.map((group) =>
        h.div(sx(h, styles.group), [
          h.div(sx(h, styles.groupTitle), [group.title]),
          ...group.items.map((item) =>
            h.button(
              [
                ...sxv(h, { "--accent": colors.accent }, styles.item, item.value === props.active && styles.itemOn),
                h.Type("button"),
                h.AriaCurrent(item.value === props.active ? "page" : "false"),
                h.OnClick(props.onChoose(item.value))
              ],
              [item.label]
            )
          )
        ])
      )
    ]),
    h.main(sx(h, styles.main), props.children)
  ])
