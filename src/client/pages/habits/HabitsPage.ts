import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "../../components/controls/Button.ts"
import { DataTable } from "../../components/data/DataTable.ts"
import { Dot, Item, Label, Value } from "../../components/data/Item.ts"
import { Meter } from "../../components/data/Meter.ts"
import { HabitListRow } from "../../components/habits/HabitListRow.ts"
import { RowName, RowNote, RowText } from "../../components/habits/TapRow.ts"
import { Card } from "../../components/layout/Card.ts"
import { Columns } from "../../components/layout/Columns.ts"
import { EmptyState } from "../../components/layout/EmptyState.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { Sheet } from "../../components/layout/Sheet.ts"
import { Stack } from "../../components/layout/Stack.ts"
import type { Category } from "../../../domains/catalogue/Category.ts"
import type { Habit } from "../../../domains/catalogue/Habit.ts"
import { hueVar } from "../../theme/themes.ts"
import type { Look } from "../../theme/themes.ts"
import { CategoryEditor } from "./editor/CategoryEditor.ts"
import { HabitEditor } from "./editor/HabitEditor.ts"
import type { Draft } from "./editor/draft.ts"
import { slotLabels } from "../../lib/wording.ts"
import { summary } from "./habit.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = {
  readonly ui: Model
  readonly look: Look
  readonly categories: ReadonlyArray<Category>
  readonly habits: ReadonlyArray<Habit>
  readonly rates: ReadonlyMap<string, number | null>
}

const editor = (h: HtmlBuilder<Message>, props: Props, draft: Draft): Html =>
  HabitEditor(h, {
    look: props.look,
    draft,
    categories: props.categories,
    toMessage: (message) => Message.GotEditor({ message }),
    onSave: Message.Saved(),
    onCancel: Message.Cancelled(),
    onArchive: Message.Archived(),
    onLog: Message.LoggedToday(),
    onNewCategory: Message.StartedCategory()
  })

const sheets = (h: HtmlBuilder<Message>, props: Props, placement: "cover" | "side"): ReadonlyArray<Html> => [
  ...Option.match(props.ui.draft, {
    onNone: () => [],
    onSome: (draft) => [Sheet(h, { placement, children: [editor(h, props, draft)] })]
  }),
  ...Option.match(props.ui.category, {
    onNone: () => [],
    onSome: (draft) => [
      Sheet(h, {
        placement,
        children: [
          CategoryEditor(h, {
            look: props.look,
            name: draft.name,
            hue: draft.hue,
            error: draft.error,
            onName: (name) => Message.ChangedCategoryName({ name }),
            onHue: (hue) => Message.ChoseCategoryHue({ hue }),
            onSave: Message.SavedCategory(),
            onCancel: Message.CancelledCategory()
          })
        ]
      })
    ]
  })
]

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

const categorySection = (h: HtmlBuilder<Message>, props: Props, category: Category): Html => {
  const habits = props.habits.filter((habit) => habit.categoryId === category.id)

  return Section(h, {
    look: props.look,
    title: category.name,
    spaced: true,
    children: [
      habits.length === 0
        ? EmptyState(h, { title: "No habits yet", text: `Nothing in ${category.name} yet.` })
        : Card(h, { look: props.look, children: habits.map((habit, index) => listRow(h, habit, index === 0)) })
    ]
  })
}

const actions = (h: HtmlBuilder<Message>) => [
  Button(h, { label: "New category", onPress: Message.StartedCategory(), tone: "quiet" }),
  Button(h, { label: "New habit", onPress: Message.StartedNew() })
]

const empty = (h: HtmlBuilder<Message>) =>
  EmptyState(h, {
    title: "Start with a category",
    text: "Categories group habits, like Fitness or Reading. Add one, then add habits to it.",
    action: { label: "New category", onPress: Message.StartedCategory() }
  })

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Habits", actions: actions(h) }),
      ...(props.categories.length === 0
        ? [empty(h)]
        : props.categories.map((category) => categorySection(h, props, category))),
      ...sheets(h, props, "cover")
    ]
  })

const categoryName = (props: Props, habit: Habit) =>
  props.categories.find((category) => category.id === habit.categoryId)?.name ?? ""

const rateCell = (h: HtmlBuilder<Message>, props: Props, habit: Habit): Html => {
  const rate = props.rates.get(habit.id) ?? null

  return Item(h, {
    children: [
      Meter(h, { hue: hueVar(habit.hue), share: (rate ?? 0) / 100 }),
      Value(h, { text: rate === null ? "–" : `${rate}%` })
    ]
  })
}

const table = (h: HtmlBuilder<Message>, props: Props): Html =>
  Card(h, {
    look: props.look,
    children: [
      DataTable(h, {
        columns: ["Habit", "Category", "Target", "When", "Weight", "Last 4 weeks"],
        rows: props.habits.map((habit) => ({
          key: habit.id,
          selected: Option.exists(props.ui.draft, (draft) => draft.habitId === habit.id),
          onSelect: Message.OpenedHabit({ id: habit.id }),
          cells: [
            Item(h, {
              children: [
                Dot(h, { hue: hueVar(habit.hue), hollow: habit.kind === "avoid" }),
                Label(h, { text: habit.name })
              ]
            }),
            categoryName(props, habit),
            summary(habit),
            slotLabels[habit.slot],
            `${habit.weight}×`,
            rateCell(h, props, habit)
          ]
        }))
      })
    ]
  })

const hasSheet = (props: Props) => Option.isSome(props.ui.draft) || Option.isSome(props.ui.category)

export const deskPage = (props: Props, h: HtmlBuilder<Message>): Html =>
  Columns(h, {
    template: hasSheet(props) ? "minmax(0, 1fr) 400px" : "minmax(0, 1fr)",
    children: [
      Stack(h, {
        gap: 0,
        children: [
          PageHeader(h, {
            look: props.look,
            title: "Habits",
            subtitle: `${props.habits.length} habits in ${props.categories.length} categories`,
            actions: actions(h)
          }),
          props.categories.length === 0 ? empty(h) : table(h, props)
        ]
      }),
      ...sheets(h, props, "side")
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
