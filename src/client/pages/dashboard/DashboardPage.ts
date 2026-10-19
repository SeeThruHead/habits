import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { Segmented } from "../../components/controls/Segmented.ts"
import { AddTileButton, Tile, TileGrid, TileHeader, TilePick, TileTools } from "../../components/dashboard/Tile.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Stack } from "../../components/layout/Stack.ts"
import { weekOptions } from "../../lib/range.ts"
import { TileRef } from "../../../domains/dashboards/model.ts"
import type { Board, Tile as TileSpec, TileKind } from "../../../domains/dashboards/model.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"
import type { Look } from "../../theme/themes.ts"
import { Slot } from "../../../domains/catalogue/model.ts"
import { slotLabels } from "./data.ts"
import type { Data, View } from "./data.ts"
import { AttentionTile } from "./tiles/AttentionTile.ts"
import { LanesTile } from "./tiles/LanesTile.ts"
import { ScoreTile } from "./tiles/ScoreTile.ts"
import { SlipsTile } from "./tiles/SlipsTile.ts"
import { SlotTile } from "./tiles/SlotTile.ts"
import { StepsTile } from "./tiles/StepsTile.ts"
import { StreaksTile } from "./tiles/StreaksTile.ts"
import { TargetsTile } from "./tiles/TargetsTile.ts"
import { TodayTile } from "./tiles/TodayTile.ts"

export type Props = {
  readonly ui: Model
  readonly look: Look
  readonly board: Board
  readonly data: Data
}

const slotOf = (ref: string): Slot => Slot.literals.find((slot) => slot === ref) ?? "morning"

const tileBody = (h: HtmlBuilder<Message>, view: View, tile: TileSpec): ReadonlyArray<Html> => {
  if (tile.kind === "score") return ScoreTile(h, view)
  if (tile.kind === "today") return TodayTile(h, view, (id, done) => Message.ToggledToday({ id, done }))
  if (tile.kind === "lanes") return LanesTile(h, view)
  if (tile.kind === "streaks") return StreaksTile(h, view)
  if (tile.kind === "attention") return AttentionTile(h, view)
  if (tile.kind === "targets") return TargetsTile(h, view)
  if (tile.kind === "steps") return StepsTile(h, view)
  if (tile.kind === "slips") return SlipsTile(h, view)

  return SlotTile(h, view, slotOf(tile.ref))
}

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

const choices: ReadonlyArray<{ readonly kind: TileKind; readonly ref: string; readonly label: string }> = [
  { kind: "score", ref: "", label: "Score and trend" },
  { kind: "today", ref: "", label: "Today" },
  { kind: "lanes", ref: "", label: "Category heatmap" },
  { kind: "streaks", ref: "", label: "Streaks" },
  { kind: "attention", ref: "", label: "Needs attention" },
  { kind: "targets", ref: "", label: "Weekly targets" },
  { kind: "steps", ref: "", label: "Steps" },
  { kind: "slips", ref: "", label: "Avoiding" },
  ...(["morning", "afternoon", "evening"] as const).map((slot) => ({
    kind: "slot" as const,
    ref: slot,
    label: `${slotLabels[slot]} habits`
  }))
]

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
