import * as Progress from "../../lib/progress.ts"
import type { Data } from "../../app/model.ts"
import type { Props } from "./HabitsPage.ts"
import type { Model } from "./update.ts"

export const rates = (data: Data): ReadonlyMap<string, number | null> => {
  const progress = Progress.progressFor(data.counts)

  return new Map(
    data.catalogue.habits.map((habit) => [habit.id, Progress.windowScore(progress(habit).values, Progress.recentDays)])
  )
}

export const propsFrom = (data: Data, ui: Model): Props => ({
  ui,
  look: data.profile.profile.preferences.appearance.look,
  categories: data.catalogue.categories,
  habits: data.catalogue.habits.filter((habit) => !habit.archived),
  rates: rates(data)
})
