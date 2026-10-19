import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "../../theme/sx.ts"
import type { Look } from "../../theme/themes.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  grid: { display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", gap: "18px", alignItems: "start" },
  tile: {
    gridColumn: "span var(--span)",
    backgroundColor: colors.surface,
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    padding: "20px",
    minWidth: 0,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: "14px"
  },
  crisp: { boxShadow: "none", borderWidth: "1px", borderStyle: "solid", borderColor: colors.line, borderRadius: "8px" },
  editing: { outlineWidth: "2px", outlineStyle: "dashed", outlineColor: colors.line, outlineOffset: "3px" },
  header: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "10px" },
  title: {
    fontSize: "13px",
    fontWeight: 750,
    textTransform: "uppercase",
    letterSpacing: "0.07em",
    color: colors.inkSoft,
    margin: 0
  },
  note: { fontSize: "13px", color: colors.inkSoft },
  tools: { display: "flex", gap: "4px", justifyContent: "flex-end" },
  tool: {
    appearance: "none",
    borderWidth: 0,
    width: "28px",
    height: "28px",
    borderRadius: "8px",
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer"
  },
  add: {
    gridColumn: "span 4",
    appearance: "none",
    borderWidth: "2px",
    borderStyle: "dashed",
    borderColor: colors.line,
    borderRadius: shape.radiusCard,
    backgroundColor: "transparent",
    color: colors.inkSoft,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 700,
    minHeight: "160px",
    cursor: "pointer"
  },
  pick: {
    appearance: "none",
    textAlign: "left",
    borderWidth: 0,
    borderRadius: "10px",
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 600,
    paddingBlock: "8px",
    paddingInline: "10px",
    cursor: "pointer",
    ":hover": { backgroundColor: colors.empty }
  }
})

type Children = { readonly children: ReadonlyArray<Html> }

export const TileGrid = <M>(h: HtmlBuilder<M>, props: Children): Html => h.div(sx(h, styles.grid), props.children)

export type TileProps = Children & {
  readonly id: string
  readonly look: Look
  readonly span: number
  readonly editing: boolean
}

export const Tile = <M>(h: HtmlBuilder<M>, props: TileProps): Html =>
  h.keyed("section")(
    props.id,
    sxv(
      h,
      { "--span": String(props.span) },
      styles.tile,
      props.look === "crisp" && styles.crisp,
      props.editing && styles.editing
    ),
    props.children
  )

export const TileHeader = <M>(h: HtmlBuilder<M>, props: { readonly title: string; readonly note?: string }): Html =>
  h.div(sx(h, styles.header), [
    h.h2(sx(h, styles.title), [props.title]),
    ...(props.note === undefined ? [] : [h.span(sx(h, styles.note), [props.note])])
  ])

export type TileToolsProps<M> = {
  readonly onEarlier: M
  readonly onLater: M
  readonly onResize: M
  readonly onRemove: M
}

const tool = <M>(h: HtmlBuilder<M>, label: string, text: string, message: M): Html =>
  h.button([...sx(h, styles.tool), h.Type("button"), h.AriaLabel(label), h.Title(label), h.OnClick(message)], [text])

export const TileTools = <M>(h: HtmlBuilder<M>, props: TileToolsProps<M>): Html =>
  h.div(sx(h, styles.tools), [
    tool(h, "Move earlier", "←", props.onEarlier),
    tool(h, "Move later", "→", props.onLater),
    tool(h, "Change size", "⤢", props.onResize),
    tool(h, "Remove", "✕", props.onRemove)
  ])

export const AddTileButton = <M>(h: HtmlBuilder<M>, props: { readonly onPress: M }): Html =>
  h.button([...sx(h, styles.add), h.Type("button"), h.OnClick(props.onPress)], ["+ Add a tile"])

export const TilePick = <M>(h: HtmlBuilder<M>, props: { readonly label: string; readonly onPick: M }): Html =>
  h.button([...sx(h, styles.pick), h.Type("button"), h.OnClick(props.onPick)], [props.label])
