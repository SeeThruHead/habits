import { Schema } from "effect"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineMessageUnion } from "foldkit/message"
import { defineView } from "foldkit/submodel"
import { Segmented } from "../../components/controls/Segmented.ts"
import { Disclosure, Divider, LaneBlock, LaneHeading } from "../../components/data/Collapsible.ts"
import { HeatmapAxis, HeatmapLane } from "../../components/data/Heatmap.ts"
import type { HeatmapLaneProps } from "../../components/data/Heatmap.ts"
import { Dot, Label, Value } from "../../components/data/Item.ts"
import { Caption, Headline, BigNumber } from "../../components/data/Stat.ts"
import { Card } from "../../components/layout/Card.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Weeks, weekOptions } from "../../lib/range.ts"
import { beforeLast, columnAverage, isWeekly, lastDays, percent, visibleDays } from "../../lib/series.ts"
import { Hue, Look, hueVar } from "../../theme/themes.ts"
import { colors } from "../../theme/tokens.stylex.ts"

export const HabitLane = Schema.Struct({ id: Schema.String, name: Schema.String, values: Schema.Array(Schema.Finite) })
export type HabitLane = typeof HabitLane.Type

export const CategoryLane = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  hue: Hue,
  habits: Schema.Array(HabitLane)
})
export type CategoryLane = typeof CategoryLane.Type

export const Model = Schema.Struct({
  look: Look,
  weeks: Weeks,
  weekLabels: Schema.Array(Schema.String),
  elapsedInWeek: Schema.Finite,
  categories: Schema.Array(CategoryLane),
  expanded: Schema.Array(Schema.String)
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  ToggledCategory: { id: Schema.String },
  ChoseWeeks: { weeks: Weeks }
})
export type Message = typeof Message.Type

const toggled = (expanded: ReadonlyArray<string>, id: string) =>
  expanded.includes(id) ? expanded.filter((open) => open !== id) : [...expanded, id]

export const update = (model: Model, message: Message): Update.Return<Model, Message> =>
  Message.match<Update.Return<Model, Message>>(message, {
    ToggledCategory: ({ id }) => ({ model: { ...model, expanded: toggled(model.expanded, id) } }),
    ChoseWeeks: ({ weeks }) => ({ model: { ...model, weeks } })
  })

const categoryValues = (category: CategoryLane) => columnAverage(category.habits.map((habit) => habit.values))

const overallValues = (categories: ReadonlyArray<CategoryLane>) => columnAverage(categories.map(categoryValues))

const daysShown = (model: Model) => visibleDays(model.weeks, model.elapsedInWeek)

const scoreOf = (values: ReadonlyArray<number>, days: number) => String(percent(lastDays(values, days)))

const laneOf = (model: Model, hue: string, values: ReadonlyArray<number>, big = false): HeatmapLaneProps => ({
  look: model.look,
  hue,
  values,
  weeks: model.weeks,
  elapsedInWeek: model.elapsedInWeek,
  big
})

const caption = (model: Model, values: ReadonlyArray<number>): string => {
  const days = daysShown(model)
  const weekly = isWeekly(model.weeks) ? ". Each dot is a week." : ""
  if (values.length < days * 2) return `over the last ${model.weeks} weeks${weekly}`
  const delta = percent(lastDays(values, days)) - percent(lastDays(beforeLast(values, days), days))

  return `${delta >= 0 ? "+" : ""}${delta} vs the ${model.weeks} weeks before${weekly}`
}

const habitLane = (h: HtmlBuilder<Message>, model: Model, category: CategoryLane, habit: HabitLane): Html =>
  LaneBlock(h, {
    nested: true,
    children: [
      LaneHeading(h, {
        quiet: true,
        children: [Label(h, { text: habit.name }), Value(h, { text: scoreOf(habit.values, daysShown(model)) })]
      }),
      HeatmapLane(h, laneOf(model, hueVar(category.hue), habit.values))
    ]
  })

const categoryLane = (h: HtmlBuilder<Message>, model: Model, category: CategoryLane): ReadonlyArray<Html> => {
  const open = model.expanded.includes(category.id)
  const values = categoryValues(category)

  return [
    LaneBlock(h, {
      children: [
        Disclosure(h, {
          open,
          onToggle: Message.ToggledCategory({ id: category.id }),
          children: [
            Dot(h, { hue: hueVar(category.hue) }),
            Label(h, { text: category.name }),
            Value(h, { text: scoreOf(values, daysShown(model)) })
          ]
        }),
        HeatmapLane(h, laneOf(model, hueVar(category.hue), values))
      ]
    }),
    ...(open ? category.habits.map((habit) => habitLane(h, model, category, habit)) : [])
  ]
}

export const page = (model: Model, h: HtmlBuilder<Message>): Html => {
  const overall = overallValues(model.categories)

  return Screen(h, {
    children: [
      PageHeader(h, {
        look: model.look,
        title: "Progress",
        actions: [
          Segmented(h, {
            look: model.look,
            label: "Range",
            options: weekOptions,
            selected: model.weeks,
            onChoose: (weeks) => Message.ChoseWeeks({ weeks })
          })
        ]
      }),
      Headline(h, {
        children: [
          BigNumber(h, { look: model.look, value: scoreOf(overall, daysShown(model)), size: "phone" }),
          Caption(h, { text: caption(model, overall) })
        ]
      }),
      Card(h, {
        look: model.look,
        padded: true,
        children: [
          LaneBlock(h, {
            children: [
              LaneHeading(h, { children: [Label(h, { text: "All habits" })] }),
              HeatmapLane(h, laneOf(model, colors.accent, overall, true)),
              HeatmapAxis(h, { look: model.look, weekLabels: model.weekLabels, weeks: model.weeks })
            ]
          }),
          Divider(h),
          ...model.categories.flatMap((category) => categoryLane(h, model, category))
        ]
      })
    ]
  })
}

export const view = defineView<Model, Message>(page)
