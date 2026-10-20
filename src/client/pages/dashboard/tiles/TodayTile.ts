import { slotLabels } from "../../../lib/wording.ts"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Caption } from "../../../components/data/Stat.ts"
import { ProgressRing } from "../../../components/data/ProgressRing.ts"
import { Stat } from "../../../components/data/Stat.ts"
import { TileHeader } from "../../../components/dashboard/Tile.ts"
import { CheckItem } from "../../../components/habits/CheckItem.ts"
import { Stack } from "../../../components/layout/Stack.ts"
import { hueVar } from "../../../theme/themes.ts"
import { Slot } from "../../../../domains/catalogue/Habit.ts"
import { slotProgress } from "../data.ts"
import type { View } from "../data.ts"
import type { HabitId } from "../../../../kernel/Ids.ts"

export const TodayTile = <M>(
  h: HtmlBuilder<M>,
  view: View,
  onToggle: (id: HabitId, done: boolean) => M
): ReadonlyArray<Html> => {
  const due = view.data.habits.filter((habit) => habit.due)
  const done = due.filter((habit) => habit.done).length

  return [
    TileHeader(h, { title: "Today", note: view.data.dateLabel }),
    Stack(h, {
      direction: "row",
      gap: 20,
      children: [
        ProgressRing(h, { share: due.length === 0 ? 0 : done / due.length, size: 72, thickness: 12 }),
        Stat(h, { value: `${done} of ${due.length}`, label: "done so far" })
      ]
    }),
    ...Slot.literals.flatMap((slot) => {
      const habits = due.filter((habit) => habit.slot === slot)
      const progress = slotProgress(view.data, slot)

      return habits.length === 0
        ? []
        : [
            Stack(h, {
              gap: 2,
              children: [
                Caption(h, { text: `${slotLabels[slot]} · ${progress.done}/${progress.due}` }),
                ...habits.map((habit) =>
                  CheckItem(h, {
                    hue: hueVar(habit.hue),
                    label: habit.name,
                    done: habit.done,
                    onToggle: onToggle(habit.id, habit.done)
                  })
                )
              ]
            })
          ]
    })
  ]
}
