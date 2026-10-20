import { calendar } from "../../lib/calendar.ts"
import { activeDoHabits } from "../../lib/derive.ts"
import { progressFor } from "../../lib/progress.ts"
import type { Data } from "../../app/model.ts"
import type { CategoryLane, Props } from "./ProgressPage.ts"
import type { Model } from "./update.ts"

export const lanes = (data: Data): ReadonlyArray<CategoryLane> => {
  const progress = progressFor(data.counts)
  const habits = activeDoHabits(data.catalogue.habits)

  return data.catalogue.categories.flatMap((category) => {
    const members = habits.filter((habit) => habit.categoryId === category.id)

    return members.length === 0
      ? []
      : [
          {
            id: category.id,
            name: category.name,
            hue: category.hue,
            habits: members.map((habit) => ({
              id: habit.id,
              name: habit.name,
              weight: habit.weight,
              values: progress(habit).values
            }))
          }
        ]
  })
}

export const propsFrom = (data: Data, ui: Model): Props => ({
  ui,
  look: data.profile.profile.preferences.appearance.look,
  ...calendar(data.counts.today),
  categories: lanes(data)
})
