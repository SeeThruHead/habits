import { Duration, Effect, Option, Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { defineView } from "foldkit/submodel"
import { CheckMark, ProgressMark, SlipMark } from "../../components/habits/Marks.ts"
import { DayHeaderCalm, DayHeaderCrisp, DayHeaderSoft } from "../../components/habits/DayHeader.ts"
import type { DayHeaderProps } from "../../components/habits/DayHeader.ts"
import {
  Hint,
  RowName,
  RowNote,
  RowText,
  RowValue,
  TapList,
  TapRow,
  holdMillis
} from "../../components/habits/TapRow.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { Hue, Look, hueVar } from "../../theme/themes.ts"

export const Slot = Schema.Literals(["morning", "afternoon", "evening", "anytime"])
export type Slot = typeof Slot.Type

export const RowKind = Schema.Literals(["check", "count", "measured", "avoid"])
export type RowKind = typeof RowKind.Type

export const Row = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  hue: Hue,
  kind: RowKind,
  slot: Slot,
  value: Schema.Finite,
  target: Schema.Finite,
  unit: Schema.String,
  note: Schema.String,
  resting: Schema.Boolean
})
export type Row = typeof Row.Type

const Press = Schema.Struct({ id: Schema.String, startedAt: Schema.Finite, fired: Schema.Boolean })

export const Model = Schema.Struct({
  look: Look,
  weekday: Schema.String,
  date: Schema.String,
  rows: Schema.Array(Row),
  press: Schema.Option(Press)
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  PressedRow: { id: Schema.String, at: Schema.Finite },
  HeldRow: { id: Schema.String, startedAt: Schema.Finite },
  ReleasedRow: { id: Schema.String },
  LeftRow: { id: Schema.String },
  KeyedRow: { id: Schema.String, key: Schema.String }
})
export type Message = typeof Message.Type

const WaitForHold = Command.define("WaitForHold", {
  args: { id: Schema.String, startedAt: Schema.Finite },
  messages: [Message.HeldRow],
  execute: ({ id, startedAt }) =>
    Effect.sleep(Duration.millis(holdMillis)).pipe(Effect.as(Message.HeldRow({ id, startedAt })))
})

const isFinished = (row: Row): boolean => row.kind !== "avoid" && row.value >= row.target

const logged = (row: Row): Row => {
  if (row.kind === "measured") return row
  if (row.kind === "avoid") return { ...row, value: row.value + 1 }

  return { ...row, value: Math.min(row.target, row.value + 1) }
}

const undone = (row: Row): Row => (row.kind === "measured" ? row : { ...row, value: Math.max(0, row.value - 1) })

const changeRow = (model: Model, id: string, change: (row: Row) => Row): Model => ({
  ...model,
  rows: model.rows.map((row) => (row.id === id ? change(row) : row))
})

const pressing = (model: Model, id: string) => Option.filter(model.press, (press) => press.id === id)

const isLiveHold = (model: Model, id: string, startedAt: number): boolean =>
  Option.exists(pressing(model, id), (press) => press.startedAt === startedAt && !press.fired)

const held = (model: Model, id: string, startedAt: number): Model => {
  if (!isLiveHold(model, id, startedAt)) return model

  return { ...changeRow(model, id, undone), press: Option.some({ id, startedAt, fired: true }) }
}

const released = (model: Model, id: string): Model => {
  const cleared = { ...model, press: Option.none() }
  const tapped = Option.exists(pressing(model, id), (press) => !press.fired)

  return tapped ? changeRow(cleared, id, logged) : cleared
}

const keyed = (model: Model, id: string, key: string): Model => {
  if (key === "Enter" || key === " ") return changeRow(model, id, logged)
  if (key === "Backspace" || key === "Delete") return changeRow(model, id, undone)

  return model
}

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    PressedRow: ({ id, at }) => ({
      model: { ...model, press: Option.some({ id, startedAt: at, fired: false }) },
      commands: [WaitForHold({ id, startedAt: at })]
    }),
    HeldRow: ({ id, startedAt }) => ({ model: held(model, id, startedAt) }),
    ReleasedRow: ({ id }) => ({ model: released(model, id) }),
    LeftRow: () => ({ model: { ...model, press: Option.none() } }),
    KeyedRow: ({ id, key }) => ({ model: keyed(model, id, key) })
  })

const slotTitles: ReadonlyArray<readonly [Slot, string]> = [
  ["morning", "Morning"],
  ["afternoon", "Afternoon"],
  ["evening", "Evening"],
  ["anytime", "Any time"]
]

const dayProgress = (model: Model): DayHeaderProps => {
  const due = model.rows.filter((row) => row.kind !== "avoid" && !row.resting)

  return { weekday: model.weekday, date: model.date, done: due.filter(isFinished).length, due: due.length }
}

const valueText = (row: Row): string => {
  if (row.kind === "count") return `${row.value} of ${row.target} ${row.unit}`
  if (row.kind === "measured") return row.value.toLocaleString("en-CA")
  if (row.kind === "avoid") return row.value === 0 ? "clean" : `${row.value} slip${row.value === 1 ? "" : "s"}`

  return ""
}

const share = (row: Row) => (row.target === 0 ? 0 : row.value / row.target)

const mark = (h: HtmlBuilder<Message>, look: Look, row: Row): Html => {
  if (row.kind === "avoid") return SlipMark(h, { look, slips: row.value })
  if (row.kind === "check" || isFinished(row)) return CheckMark(h, { look, done: isFinished(row) })
  if (row.kind === "count") return ProgressMark(h, { look, share: share(row), count: String(row.value) })

  return ProgressMark(h, { look, share: share(row) })
}

const isHolding = (model: Model, row: Row): boolean => Option.exists(pressing(model, row.id), (press) => !press.fired)

const habitRow = (h: HtmlBuilder<Message>, model: Model, row: Row, first: boolean): Html => {
  const value = valueText(row)
  const done = isFinished(row)

  return TapRow(h, {
    id: row.id,
    look: model.look,
    hue: hueVar(row.hue),
    label: [row.name, value, done ? "done" : ""].filter((part) => part !== "").join(", "),
    done,
    first,
    holding: isHolding(model, row),
    onPress: (at) => Message.PressedRow({ id: row.id, at }),
    onRelease: Message.ReleasedRow({ id: row.id }),
    onLeave: Message.LeftRow({ id: row.id }),
    onKey: (key) => Message.KeyedRow({ id: row.id, key }),
    children: [
      mark(h, model.look, row),
      RowText(h, {
        children: [
          RowName(h, { text: row.name, muted: row.resting }),
          ...(row.note === "" ? [] : [RowNote(h, { text: row.note })])
        ]
      }),
      ...(value === "" ? [] : [RowValue(h, { text: value, strong: done })])
    ]
  })
}

const section = (
  h: HtmlBuilder<Message>,
  model: Model,
  title: string,
  rows: ReadonlyArray<Row>
): ReadonlyArray<Html> =>
  rows.length === 0
    ? []
    : [
        Section(h, {
          look: model.look,
          title,
          children: [
            TapList(h, { look: model.look, children: rows.map((row, index) => habitRow(h, model, row, index === 0)) })
          ]
        })
      ]

const header = (h: HtmlBuilder<Message>, model: Model): Html => {
  if (model.look === "crisp") return DayHeaderCrisp(h, dayProgress(model))
  if (model.look === "calm") return DayHeaderCalm(h, dayProgress(model))

  return DayHeaderSoft(h, dayProgress(model))
}

export const page = (model: Model, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    roomy: model.look !== "soft",
    children: [
      header(h, model),
      ...slotTitles.flatMap(([slot, title]) =>
        section(
          h,
          model,
          title,
          model.rows.filter((row) => row.slot === slot && row.kind !== "avoid")
        )
      ),
      ...section(
        h,
        model,
        "Avoiding",
        model.rows.filter((row) => row.kind === "avoid")
      ),
      Hint(h, { text: "Tap to log. Hold to undo." })
    ]
  })

export const view = defineView<Model, Message>(page)
