import type { Html, HtmlBuilder } from "foldkit/html"
import { Slot } from "../../../../domains/catalogue/Habit.ts"
import { TileKind } from "../../../../domains/dashboards/Board.ts"
import { slotLabels } from "../../../lib/wording.ts"
import type { View } from "../data.ts"
import { Message } from "../update.ts"
import { AttentionTile } from "./AttentionTile.ts"
import { LanesTile } from "./LanesTile.ts"
import { ScoreTile } from "./ScoreTile.ts"
import { SlipsTile } from "./SlipsTile.ts"
import { SlotTile } from "./SlotTile.ts"
import { StepsTile } from "./StepsTile.ts"
import { StreaksTile } from "./StreaksTile.ts"
import { TargetsTile } from "./TargetsTile.ts"
import { TodayTile } from "./TodayTile.ts"

type Render = (h: HtmlBuilder<Message>, view: View, ref: string) => ReadonlyArray<Html>

type Definition = { readonly label: string; readonly refs: ReadonlyArray<string>; readonly render: Render }

const timesOfDay = ["morning", "afternoon", "evening"] as const

const slotOf = (ref: string): Slot => Slot.literals.find((slot) => slot === ref) ?? "morning"

export const tiles: { readonly [kind in TileKind]: Definition } = {
  score: { label: "Score and trend", refs: [""], render: (h, view) => ScoreTile(h, view) },
  today: {
    label: "Today",
    refs: [""],
    render: (h, view) => TodayTile(h, view, (id, done) => Message.ToggledToday({ id, done }))
  },
  lanes: { label: "Category heatmap", refs: [""], render: (h, view) => LanesTile(h, view) },
  streaks: { label: "Streaks", refs: [""], render: (h, view) => StreaksTile(h, view) },
  attention: { label: "Needs attention", refs: [""], render: (h, view) => AttentionTile(h, view) },
  targets: { label: "Weekly targets", refs: [""], render: (h, view) => TargetsTile(h, view) },
  steps: { label: "Steps", refs: [""], render: (h, view) => StepsTile(h, view) },
  slips: { label: "Avoiding", refs: [""], render: (h, view) => SlipsTile(h, view) },
  slot: { label: "habits", refs: timesOfDay, render: (h, view, ref) => SlotTile(h, view, slotOf(ref)) }
}

const labelOf = (kind: TileKind, ref: string): string =>
  ref === "" ? tiles[kind].label : `${slotLabels[slotOf(ref)]} ${tiles[kind].label}`

export const choices: ReadonlyArray<{ readonly kind: TileKind; readonly ref: string; readonly label: string }> =
  TileKind.literals.flatMap((kind) => tiles[kind].refs.map((ref) => ({ kind, ref, label: labelOf(kind, ref) })))
