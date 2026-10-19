import { Schema } from "effect"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { Segmented } from "../../components/controls/Segmented.ts"
import { AddTileButton, Tile, TileGrid, TileHeader, TilePick, TileTools } from "../../components/dashboard/Tile.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Stack } from "../../components/layout/Stack.ts"
import { Weeks, weekOptions } from "../../lib/range.ts"
import { Look } from "../../theme/themes.ts"
import { Data, Slot, slotLabels } from "./data.ts"
import type { View } from "./data.ts"
import { AttentionTile } from "./tiles/AttentionTile.ts"
import { GroupTile } from "./tiles/GroupTile.ts"
import { LanesTile } from "./tiles/LanesTile.ts"
import { ScoreTile } from "./tiles/ScoreTile.ts"
import { SlipsTile } from "./tiles/SlipsTile.ts"
import { SlotTile } from "./tiles/SlotTile.ts"
import { StepsTile } from "./tiles/StepsTile.ts"
import { StreaksTile } from "./tiles/StreaksTile.ts"
import { TargetsTile } from "./tiles/TargetsTile.ts"
import { TodayTile } from "./tiles/TodayTile.ts"

export const TileKind = Schema.Literals([
  "score",
  "today",
  "lanes",
  "streaks",
  "attention",
  "targets",
  "steps",
  "slips",
  "slot",
  "group"
])
export type TileKind = typeof TileKind.Type

export const Span = Schema.Literals([4, 6, 8, 12])
export type Span = typeof Span.Type

export const TileSpec = Schema.Struct({ id: Schema.String, kind: TileKind, span: Span, ref: Schema.String })
export type TileSpec = typeof TileSpec.Type

export const Board = Schema.Struct({ id: Schema.String, name: Schema.String, tiles: Schema.Array(TileSpec) })
export type Board = typeof Board.Type

export const Model = Schema.Struct({
  look: Look,
  weeks: Weeks,
  boards: Schema.Array(Board),
  board: Schema.String,
  editing: Schema.Boolean,
  adding: Schema.Boolean,
  data: Data
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  ChoseWeeks: { weeks: Weeks },
  ToggledEditing: {},
  ToggledAdding: {},
  RemovedTile: { id: Schema.String },
  ResizedTile: { id: Schema.String },
  MovedTile: { id: Schema.String, by: Schema.Finite },
  AddedTile: { kind: TileKind, ref: Schema.String },
  ToggledToday: { id: Schema.String }
})
export type Message = typeof Message.Type

const nextSpan: { readonly [span in Span]: Span } = { 4: 6, 6: 8, 8: 12, 12: 4 }

const defaultSpan: { readonly [kind in TileKind]: Span } = {
  score: 8,
  today: 4,
  lanes: 8,
  streaks: 4,
  attention: 4,
  targets: 4,
  steps: 6,
  slips: 6,
  slot: 4,
  group: 4
}

const changeTiles = (model: Model, change: (tiles: ReadonlyArray<TileSpec>) => ReadonlyArray<TileSpec>): Model => ({
  ...model,
  boards: model.boards.map((board) => (board.id === model.board ? { ...board, tiles: change(board.tiles) } : board))
})

const moved = (tiles: ReadonlyArray<TileSpec>, id: string, by: number): ReadonlyArray<TileSpec> => {
  const from = tiles.findIndex((tile) => tile.id === id)
  const tile = tiles[from]
  if (tile === undefined) return tiles
  const to = Math.min(tiles.length - 1, Math.max(0, from + by))
  const without = tiles.filter((other) => other.id !== id)

  return [...without.slice(0, to), tile, ...without.slice(to)]
}

const added = (tiles: ReadonlyArray<TileSpec>, kind: TileKind, ref: string): ReadonlyArray<TileSpec> => [
  ...tiles,
  { id: `${kind}-${ref}-${tiles.length + 1}`, kind, ref, span: defaultSpan[kind] }
]

const setToday = (values: ReadonlyArray<number>, done: boolean) => [...values.slice(0, -1), done ? 1 : 0]

const toggledToday = (model: Model, id: string): Model => ({
  ...model,
  data: {
    ...model.data,
    habits: model.data.habits.map((habit) =>
      habit.id === id
        ? {
            ...habit,
            doneToday: !habit.doneToday,
            values: setToday(habit.values, !habit.doneToday),
            doneThisWeek: Math.max(0, habit.doneThisWeek + (habit.doneToday ? -1 : 1))
          }
        : habit
    )
  }
})

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    ChoseWeeks: ({ weeks }) => ({ model: { ...model, weeks } }),
    ToggledEditing: () => ({ model: { ...model, editing: !model.editing, adding: false } }),
    ToggledAdding: () => ({ model: { ...model, adding: !model.adding } }),
    RemovedTile: ({ id }) => ({ model: changeTiles(model, (tiles) => tiles.filter((tile) => tile.id !== id)) }),
    ResizedTile: ({ id }) => ({
      model: changeTiles(model, (tiles) =>
        tiles.map((tile) => (tile.id === id ? { ...tile, span: nextSpan[tile.span] } : tile))
      )
    }),
    MovedTile: ({ id, by }) => ({ model: changeTiles(model, (tiles) => moved(tiles, id, by)) }),
    AddedTile: ({ kind, ref }) => ({
      model: { ...changeTiles(model, (tiles) => added(tiles, kind, ref)), adding: false }
    }),
    ToggledToday: ({ id }) => ({ model: toggledToday(model, id) })
  })

const slotOf = (ref: string): Slot => Slot.literals.find((slot) => slot === ref) ?? "morning"

const tileBody = (h: HtmlBuilder<Message>, view: View, tile: TileSpec): ReadonlyArray<Html> => {
  if (tile.kind === "score") return ScoreTile(h, view)
  if (tile.kind === "today") return TodayTile(h, view, (id) => Message.ToggledToday({ id }))
  if (tile.kind === "lanes") return LanesTile(h, view)
  if (tile.kind === "streaks") return StreaksTile(h, view)
  if (tile.kind === "attention") return AttentionTile(h, view)
  if (tile.kind === "targets") return TargetsTile(h, view)
  if (tile.kind === "steps") return StepsTile(h, view)
  if (tile.kind === "slips") return SlipsTile(h, view)
  if (tile.kind === "group") return GroupTile(h, view, tile.ref)

  return SlotTile(h, view, slotOf(tile.ref))
}

const tile = (h: HtmlBuilder<Message>, model: Model, view: View, spec: TileSpec): Html =>
  Tile(h, {
    id: spec.id,
    look: model.look,
    span: spec.span,
    editing: model.editing,
    children: [
      ...(model.editing
        ? [
            TileTools(h, {
              onEarlier: Message.MovedTile({ id: spec.id, by: -1 }),
              onLater: Message.MovedTile({ id: spec.id, by: 1 }),
              onResize: Message.ResizedTile({ id: spec.id }),
              onRemove: Message.RemovedTile({ id: spec.id })
            })
          ]
        : []),
      ...tileBody(h, view, spec)
    ]
  })

const choices = (
  model: Model
): ReadonlyArray<{ readonly kind: TileKind; readonly ref: string; readonly label: string }> => [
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
  })),
  ...model.data.groups.map((group) => ({ kind: "group" as const, ref: group.id, label: `Group: ${group.name}` }))
]

const adder = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => {
  if (!model.editing) return []
  if (!model.adding) return [AddTileButton(h, { onPress: Message.ToggledAdding() })]

  return [
    Tile(h, {
      id: "picker",
      look: model.look,
      span: 4,
      editing: true,
      children: [
        TileHeader(h, { title: "Add a tile" }),
        Stack(h, {
          gap: 2,
          children: choices(model).map((choice) =>
            TilePick(h, { label: choice.label, onPick: Message.AddedTile({ kind: choice.kind, ref: choice.ref }) })
          )
        })
      ]
    })
  ]
}

export const page = (model: Model, h: HtmlBuilder<Message>): Html => {
  const board = model.boards.find((candidate) => candidate.id === model.board)
  const view: View = { look: model.look, weeks: model.weeks, data: model.data }

  return Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: model.look,
        title: board?.name ?? "Dashboard",
        subtitle: model.data.dateLabel,
        actions: [
          Segmented(h, {
            look: model.look,
            label: "Range",
            options: weekOptions,
            selected: model.weeks,
            onChoose: (weeks) => Message.ChoseWeeks({ weeks })
          }),
          Button(h, {
            label: model.editing ? "Done" : "Edit layout",
            onPress: Message.ToggledEditing(),
            tone: model.editing ? "primary" : "quiet"
          })
        ]
      }),
      TileGrid(h, {
        children: [...(board?.tiles ?? []).map((spec) => tile(h, model, view, spec)), ...adder(h, model)]
      })
    ]
  })
}

export const view = defineView<Model, Message>(page)
