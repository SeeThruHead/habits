import { defineView } from "foldkit/submodel"
import type { Html, HtmlBuilder } from "foldkit/html"
import { CheckMark, ProgressMark, SlipMark } from "../../components/habits/Marks.ts"
import { DayHeaderCalm, DayHeaderCrisp, DayHeaderSoft } from "../../components/habits/DayHeader.ts"
import type { DayHeaderProps } from "../../components/habits/DayHeader.ts"
import { Hint, RowName, RowNote, RowText, RowValue, TapList, TapRow } from "../../components/habits/TapRow.ts"
import { EmptyState } from "../../components/layout/EmptyState.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import type { Slot } from "../../../domains/catalogue/Habit.ts"
import type { Hue } from "../../../domains/catalogue/Hue.ts"
import type { Look } from "../../theme/themes.ts"
import type { HabitId } from "../../../kernel/Ids.ts"
import { hueVar } from "../../theme/themes.ts"
import { Message, isHolding } from "./update.ts"
import type { Model } from "./update.ts"

export type RowKind = "check" | "count" | "measured" | "avoid"

export type Row = {
  readonly id: HabitId
  readonly name: string
  readonly hue: Hue
  readonly kind: RowKind
  readonly slot: Slot
  readonly value: number
  readonly target: number
  readonly unit: string
  readonly note: string
  readonly done: boolean
  readonly due: boolean
}

export type Props = {
  readonly ui: Model
  readonly look: Look
  readonly weekday: string
  readonly date: string
  readonly rows: ReadonlyArray<Row>
}

const slotTitles: ReadonlyArray<readonly [Slot, string]> = [
  ["morning", "Morning"],
  ["afternoon", "Afternoon"],
  ["evening", "Evening"],
  ["anytime", "Any time"]
]

const dayProgress = (model: Props): DayHeaderProps => {
  const due = model.rows.filter((row) => row.due)

  return { weekday: model.weekday, date: model.date, done: due.filter((row) => row.done).length, due: due.length }
}

const valueText = (row: Row): string => {
  if (row.kind === "count") return `${row.value} of ${row.target} ${row.unit}`
  if (row.kind === "measured") return row.value.toLocaleString("en-CA")
  if (row.kind === "avoid") return row.value === 0 ? "Avoided" : "Slipped"

  return ""
}

const share = (row: Row) => (row.target === 0 ? 0 : row.value / row.target)

const mark = (h: HtmlBuilder<Message>, look: Look, row: Row): Html => {
  if (row.kind === "avoid") return SlipMark(h, { look, slips: row.value })
  if (row.kind === "check" || row.done) return CheckMark(h, { look, done: row.done })
  if (row.kind === "count") return ProgressMark(h, { look, share: share(row), count: String(row.value) })

  return ProgressMark(h, { look, share: share(row) })
}

const habitRow = (h: HtmlBuilder<Message>, model: Props, row: Row, first: boolean): Html => {
  const value = valueText(row)
  const done = row.done

  return TapRow(h, {
    id: row.id,
    look: model.look,
    hue: hueVar(row.hue),
    label: [row.name, value, done ? "done" : ""].filter((part) => part !== "").join(", "),
    done,
    first,
    holding: isHolding(model.ui, row.id),
    onPress: (at, x, y) => Message.PressedRow({ id: row.id, at, x, y, avoid: row.kind === "avoid" }),
    onMove: (x, y) => Message.MovedRow({ id: row.id, x, y }),
    onRelease: Message.ReleasedRow({ id: row.id }),
    onTap: Message.TappedRow({ id: row.id, avoid: row.kind === "avoid" }),
    onLeave: Message.LeftRow({ id: row.id }),
    onKey: (key) => Message.KeyedRow({ id: row.id, key, avoid: row.kind === "avoid" }),
    children: [
      mark(h, model.look, row),
      RowText(h, {
        children: [RowName(h, { text: row.name }), ...(row.note === "" ? [] : [RowNote(h, { text: row.note })])]
      }),
      ...(value === "" ? [] : [RowValue(h, { text: value, strong: done })])
    ]
  })
}

const section = (
  h: HtmlBuilder<Message>,
  model: Props,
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

const header = (h: HtmlBuilder<Message>, model: Props): Html => {
  if (model.look === "crisp") return DayHeaderCrisp(h, dayProgress(model))
  if (model.look === "calm") return DayHeaderCalm(h, dayProgress(model))

  return DayHeaderSoft(h, dayProgress(model))
}

export const page = (model: Props, h: HtmlBuilder<Message>): Html =>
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
      ...(model.rows.length === 0
        ? [
            EmptyState(h, {
              title: "Nothing to do yet",
              text: "Add your first habit to start tracking.",
              action: { label: "Add a habit", onPress: Message.PressedAddHabit() }
            })
          ]
        : [Hint(h, { text: "Tap to log. Hold to undo. Hold an avoided habit to record a slip." })])
    ]
  })

export const view = defineView<Props, Message>(page)
