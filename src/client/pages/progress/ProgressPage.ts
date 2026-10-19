import type { Html, HtmlBuilder } from "foldkit/html"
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
import { weekOptions } from "../../lib/range.ts"
import * as Progress from "../../lib/progress.ts"
import type { DayScore } from "../../lib/progress.ts"
import { beforeLast, lastDays } from "../../../kernel/Series.ts"
import type { CategoryId, HabitId } from "../../../kernel/Ids.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"
import { isWeekly, visibleDays } from "../../lib/series.ts"
import { hueVar } from "../../theme/themes.ts"
import type { Hue, Look } from "../../theme/themes.ts"
import { colors } from "../../theme/tokens.stylex.ts"

export type HabitLane = {
  readonly id: HabitId
  readonly name: string
  readonly weight: number
  readonly values: ReadonlyArray<DayScore>
}

export type CategoryLane = {
  readonly id: CategoryId
  readonly name: string
  readonly hue: Hue
  readonly habits: ReadonlyArray<HabitLane>
}

export type Props = {
  readonly ui: Model
  readonly look: Look
  readonly weekLabels: ReadonlyArray<string>
  readonly elapsedInWeek: number
  readonly categories: ReadonlyArray<CategoryLane>
}

const categoryValues = (category: CategoryLane) => Progress.combined(category.habits)

const overallValues = (categories: ReadonlyArray<CategoryLane>) =>
  Progress.combined(categories.flatMap((category) => category.habits))

const daysShown = (model: Props) => visibleDays(model.ui.weeks, model.elapsedInWeek)

const scoreOf = (values: ReadonlyArray<DayScore>, days: number) =>
  Progress.scoreText(Progress.windowScore(values, days))

const laneOf = (model: Props, hue: string, values: ReadonlyArray<DayScore>, big = false): HeatmapLaneProps => ({
  look: model.look,
  hue,
  values,
  weeks: model.ui.weeks,
  elapsedInWeek: model.elapsedInWeek,
  big
})

const dayCount = (days: number) => `${days} ${days === 1 ? "day" : "days"}`

const caption = (model: Props, values: ReadonlyArray<DayScore>): string => {
  const window = daysShown(model)
  const weekly = isWeekly(model.ui.weeks) ? ". Each dot is a week." : ""
  const tracked = Progress.trackedDays(lastDays(values, window))
  const before = Progress.trackedDays(lastDays(beforeLast(values, window), window))
  if (tracked < window) return `since tracking began, ${dayCount(tracked)}${weekly}`
  if (before < window) return `over the last ${model.ui.weeks} weeks${weekly}`
  const delta = (Progress.windowScore(values, window) ?? 0) - (Progress.previousWindowScore(values, window) ?? 0)

  return `${delta >= 0 ? "+" : ""}${delta} vs the ${model.ui.weeks} weeks before${weekly}`
}

const habitLane = (h: HtmlBuilder<Message>, model: Props, category: CategoryLane, habit: HabitLane): Html =>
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

const categoryLane = (h: HtmlBuilder<Message>, model: Props, category: CategoryLane): ReadonlyArray<Html> => {
  const open = model.ui.expanded.includes(category.id)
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

export const page = (model: Props, h: HtmlBuilder<Message>): Html => {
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
            selected: model.ui.weeks,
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
              HeatmapAxis(h, { look: model.look, weekLabels: model.weekLabels, weeks: model.ui.weeks })
            ]
          }),
          Divider(h),
          ...model.categories.flatMap((category) => categoryLane(h, model, category))
        ]
      })
    ]
  })
}

export const view = defineView<Props, Message>(page)
