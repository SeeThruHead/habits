import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { DataTable } from "../../components/data/DataTable.ts"
import { Dot, Item, Label, Value } from "../../components/data/Item.ts"
import { Meter } from "../../components/data/Meter.ts"
import { HabitListRow } from "../../components/habits/HabitListRow.ts"
import { RowName, RowNote, RowText } from "../../components/habits/TapRow.ts"
import { Card } from "../../components/layout/Card.ts"
import { Columns } from "../../components/layout/Columns.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { Sheet } from "../../components/layout/Sheet.ts"
import { Look, hueVar } from "../../theme/themes.ts"
import * as Editor from "./editor/HabitEditor.ts"
import { Category, Habit, slotLabels, summary } from "./habit.ts"

const Draft = Schema.Struct({ habit: Habit, isNew: Schema.Boolean })
type Draft = typeof Draft.Type

export const Model = Schema.Struct({
  look: Look,
  categories: Schema.Array(Category),
  habits: Schema.Array(Habit),
  draft: Schema.Option(Draft)
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  OpenedHabit: { id: Schema.String },
  StartedNew: {},
  Cancelled: {},
  Saved: {},
  Archived: {},
  GotEditor: { message: Editor.Message }
})
export type Message = typeof Message.Type

const blank = (model: Model): Habit => ({
  id: `new-${model.habits.length + 1}`,
  name: "",
  category: model.categories[0]?.id ?? "",
  hue: model.categories[0]?.hue ?? "sage",
  kind: "do",
  measure: "check",
  target: 1,
  unit: "",
  perWeek: 7,
  restDays: 0,
  slot: "anytime",
  weight: 1,
  streak: false,
  rate: 0
})

const opened = (model: Model, id: string): Model => ({
  ...model,
  draft: Option.map(Option.fromNullishOr(model.habits.find((habit) => habit.id === id)), (habit) => ({
    habit,
    isNew: false
  }))
})

const saved = (model: Model, { habit, isNew }: Draft): Model => ({
  ...model,
  draft: Option.none(),
  habits: isNew ? [...model.habits, habit] : model.habits.map((old) => (old.id === habit.id ? habit : old))
})

const archived = (model: Model, { habit }: Draft): Model => ({
  ...model,
  draft: Option.none(),
  habits: model.habits.filter((old) => old.id !== habit.id)
})

const withDraft = (model: Model, change: (model: Model, draft: Draft) => Model): Model =>
  Option.match(model.draft, { onNone: () => model, onSome: (draft) => change(model, draft) })

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    OpenedHabit: ({ id }) => ({ model: opened(model, id) }),
    StartedNew: () => ({ model: { ...model, draft: Option.some({ habit: blank(model), isNew: true }) } }),
    Cancelled: () => ({ model: { ...model, draft: Option.none() } }),
    Saved: () => ({ model: withDraft(model, saved) }),
    Archived: () => ({ model: withDraft(model, archived) }),
    GotEditor: ({ message: child }) => ({
      model: {
        ...model,
        draft: Option.map(model.draft, (draft) => ({ ...draft, habit: Editor.update(draft.habit, child) }))
      }
    })
  })

const editor = (h: HtmlBuilder<Message>, model: Model, draft: Draft): Html =>
  Editor.HabitEditor(h, {
    look: model.look,
    habit: draft.habit,
    isNew: draft.isNew,
    categories: model.categories,
    toMessage: (message) => Message.GotEditor({ message }),
    onSave: Message.Saved(),
    onCancel: Message.Cancelled(),
    onArchive: Message.Archived()
  })

const listRow = (h: HtmlBuilder<Message>, habit: Habit, first: boolean): Html =>
  HabitListRow(h, {
    first,
    onOpen: Message.OpenedHabit({ id: habit.id }),
    children: [
      Dot(h, { hue: hueVar(habit.hue), hollow: habit.kind === "avoid" }),
      RowText(h, {
        children: [
          RowName(h, { text: habit.name }),
          RowNote(h, { text: `${summary(habit)} · ${slotLabels[habit.slot]}` })
        ]
      })
    ]
  })

const categorySection = (h: HtmlBuilder<Message>, model: Model, category: Category): ReadonlyArray<Html> => {
  const habits = model.habits.filter((habit) => habit.category === category.id)

  return habits.length === 0
    ? []
    : [
        Section(h, {
          look: model.look,
          title: category.name,
          spaced: true,
          children: [
            Card(h, { look: model.look, children: habits.map((habit, index) => listRow(h, habit, index === 0)) })
          ]
        })
      ]
}

export const page = (model: Model, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, {
        look: model.look,
        title: "Habits",
        actions: [Button(h, { label: "New", onPress: Message.StartedNew() })]
      }),
      ...model.categories.flatMap((category) => categorySection(h, model, category)),
      ...Option.match(model.draft, {
        onNone: () => [],
        onSome: (draft) => [Sheet(h, { placement: "cover", children: [editor(h, model, draft)] })]
      })
    ]
  })

const categoryName = (model: Model, id: string) => model.categories.find((category) => category.id === id)?.name ?? ""

const rateCell = (h: HtmlBuilder<Message>, habit: Habit): Html =>
  Item(h, {
    children: [
      Meter(h, { hue: hueVar(habit.hue), share: habit.rate }),
      Value(h, { text: `${Math.round(habit.rate * 100)}%` })
    ]
  })

const table = (h: HtmlBuilder<Message>, model: Model): Html =>
  Card(h, {
    look: model.look,
    children: [
      DataTable(h, {
        columns: ["Habit", "Category", "Target", "When", "Weight", "Last 4 weeks"],
        rows: model.habits.map((habit) => ({
          key: habit.id,
          selected: Option.exists(model.draft, (draft) => draft.habit.id === habit.id),
          onSelect: Message.OpenedHabit({ id: habit.id }),
          cells: [
            Item(h, {
              children: [
                Dot(h, { hue: hueVar(habit.hue), hollow: habit.kind === "avoid" }),
                Label(h, { text: habit.name })
              ]
            }),
            categoryName(model, habit.category),
            summary(habit),
            slotLabels[habit.slot],
            `${habit.weight}×`,
            rateCell(h, habit)
          ]
        }))
      })
    ]
  })

export const deskPage = (model: Model, h: HtmlBuilder<Message>): Html =>
  Columns(h, {
    template: Option.isSome(model.draft) ? "minmax(0, 1fr) 400px" : "minmax(0, 1fr)",
    children: [
      Columns(h, {
        template: "minmax(0, 1fr)",
        gap: 0,
        children: [
          PageHeader(h, {
            look: model.look,
            title: "Habits",
            subtitle: `${model.habits.length} habits`,
            actions: [Button(h, { label: "New habit", onPress: Message.StartedNew() })]
          }),
          table(h, model)
        ]
      }),
      ...Option.match(model.draft, {
        onNone: () => [],
        onSome: (draft) => [Sheet(h, { placement: "side", children: [editor(h, model, draft)] })]
      })
    ]
  })

export const view = defineView<Model, Message>(page)

export const deskView = defineView<Model, Message>(deskPage)
