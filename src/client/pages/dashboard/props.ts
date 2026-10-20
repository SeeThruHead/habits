import type { Board } from "../../../domains/dashboards/Board.ts"
import type { Habit } from "../../../domains/catalogue/Habit.ts"
import { lastDays } from "../../../kernel/Series.ts"
import { calendar } from "../../lib/calendar.ts"
import { longDate, weekdayOf } from "../../lib/derive.ts"
import { progressFor } from "../../lib/progress.ts"
import type { Data as Loaded } from "../../app/model.ts"
import type { Props } from "./DashboardPage.ts"
import type { Data } from "./data.ts"
import type { Model } from "./update.ts"

const defaultStepGoal = 10000

const stepGoal = (habits: ReadonlyArray<Habit>) =>
  habits.find((habit) => habit.measure === "health")?.target ?? defaultStepGoal

export const dashboardData = (data: Loaded): Data => {
  const progress = progressFor(data.counts)
  const today = data.counts.today
  const habits = data.catalogue.habits.filter((habit) => !habit.archived)
  const steps = habits.find((habit) => habit.measure === "health" && habit.kind === "do")

  return {
    habits: habits.map((habit) => {
      const summary = progress(habit)

      return {
        id: habit.id,
        name: habit.name,
        category: habit.categoryId,
        hue: habit.hue,
        slot: habit.slot,
        kind: habit.kind,
        weight: habit.weight,
        values: summary.values,
        slips: summary.dailyCounts,
        streak: summary.streak,
        perWeek: habit.perWeek,
        doneThisWeek: summary.doneThisWeek,
        done: summary.done,
        due: summary.due
      }
    }),
    categories: data.catalogue.categories.map((category) => ({
      id: category.id,
      name: category.name,
      hue: category.hue
    })),
    steps: steps === undefined ? [] : lastDays(progress(steps).dailyCounts, 183),
    stepGoal: stepGoal(habits),
    ...calendar(today),
    dateLabel: `${weekdayOf(today)}, ${longDate(today)}`
  }
}

export const propsFrom = (data: Loaded, ui: Model, board: Board): Props => ({
  ui,
  look: data.profile.profile.preferences.appearance.look,
  board,
  data: dashboardData(data)
})
