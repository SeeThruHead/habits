import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { Segmented } from "../../components/controls/Segmented.ts"
import { AddTileButton, Tile, TileGrid, TileHeader, TilePick, TileTools } from "../../components/dashboard/Tile.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Stack } from "../../components/layout/Stack.ts"
import { weekOptions } from "../../lib/range.ts"
import { TileRef } from "../../../domains/dashboards/Board.ts"
import type { Board, Tile as TileSpec } from "../../../domains/dashboards/Board.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"
import type { Look } from "../../theme/themes.ts"
import type { Data, View } from "./data.ts"
import { choices, tiles } from "./tiles/registry.ts"

export type Props = {
  readonly ui: Model
  readonly look: Look
  readonly board: Board
  readonly data: Data
}

const tileBody = (h: HtmlBuilder<Message>, view: View, tile: TileSpec): ReadonlyArray<Html> =>
  tiles[tile.kind].render(h, view, tile.ref)

const tile = (h: HtmlBuilder<Message>, props: Props, view: View, spec: TileSpec): Html =>
  Tile(h, {
    id: spec.key,
    look: props.look,
    span: spec.span,
    editing: props.ui.editing,
    children: [
      ...(props.ui.editing
        ? [
            TileTools(h, {
              onEarlier: Message.MovedTile({ key: spec.key, by: -1 }),
              onLater: Message.MovedTile({ key: spec.key, by: 1 }),
              onResize: Message.ResizedTile({ key: spec.key }),
              onRemove: Message.RemovedTile({ key: spec.key })
            })
          ]
        : []),
      ...tileBody(h, view, spec)
    ]
  })

const adder = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> => {
  if (!props.ui.editing) return []
  if (!props.ui.adding) return [AddTileButton(h, { onPress: Message.ToggledAdding() })]

  return [
    Tile(h, {
      id: "picker",
      look: props.look,
      span: 4,
      editing: true,
      children: [
        TileHeader(h, { title: "Add a tile" }),
        Stack(h, {
          gap: 2,
          children: choices.map((choice) =>
            TilePick(h, {
              label: choice.label,
              onPick: Message.AddedTile({ kind: choice.kind, ref: TileRef.make(choice.ref) })
            })
          )
        })
      ]
    })
  ]
}

export const page = (props: Props, h: HtmlBuilder<Message>): Html => {
  const view: View = { look: props.look, weeks: props.ui.weeks, data: props.data }

  return Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: props.board.name,
        subtitle: props.data.dateLabel,
        actions: [
          Segmented(h, {
            look: props.look,
            label: "Range",
            options: weekOptions,
            selected: props.ui.weeks,
            onChoose: (weeks) => Message.ChoseWeeks({ weeks })
          }),
          Button(h, {
            label: props.ui.editing ? "Done" : "Edit layout",
            onPress: Message.ToggledEditing(),
            tone: props.ui.editing ? "primary" : "quiet"
          })
        ]
      }),
      TileGrid(h, {
        children: [...props.board.tiles.map((spec) => tile(h, props, view, spec)), ...adder(h, props)]
      })
    ]
  })
}

export const view = defineView<Props, Message>(page)
