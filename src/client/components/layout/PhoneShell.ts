import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  shell: { display: "flex", flexDirection: "column", height: "100%" },
  body: {
    flex: 1,
    overflowY: "auto",
    overscrollBehavior: "contain",
    WebkitOverflowScrolling: "touch",
    position: "relative",
    paddingTop: "env(safe-area-inset-top)"
  },
  tabs: {
    display: "flex",
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    paddingBottom: "max(18px, env(safe-area-inset-bottom))"
  },
  tab: {
    flex: 1,
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.inkFaint,
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    paddingBlock: "12px",
    cursor: "pointer"
  },
  tabOn: { color: colors.accent }
})

export type Tab<A> = { readonly value: A; readonly label: string }

export type PhoneShellProps<M, A> = {
  readonly tabs: ReadonlyArray<Tab<A>>
  readonly active: A
  readonly onChoose: (value: A) => M
  readonly onScroll?: M
  readonly children: ReadonlyArray<Html>
}

const scrolling = <M>(h: HtmlBuilder<M>, onScroll: M | undefined) =>
  onScroll === undefined ? [] : [h.OnScroll(() => onScroll)]

export const PhoneShell = <M, const A extends string>(h: HtmlBuilder<M>, props: PhoneShellProps<M, A>): Html =>
  h.div(sx(h, styles.shell), [
    h.main([...sx(h, styles.body), ...scrolling(h, props.onScroll)], props.children),
    h.nav(
      sx(h, styles.tabs),
      props.tabs.map((tab) =>
        h.button(
          [
            ...sx(h, styles.tab, tab.value === props.active && styles.tabOn),
            h.Type("button"),
            h.AriaCurrent(tab.value === props.active ? "page" : "false"),
            h.OnClick(props.onChoose(tab.value))
          ],
          [tab.label]
        )
      )
    )
  ])
