import { assert, describe, it } from "@effect/vitest"
import { Count } from "../../domains/tracking/DayCount.ts"
import { CategoryName } from "../../domains/catalogue/Category.ts"
import { Weight } from "../../domains/catalogue/Habit.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { addDays, weekStart } from "../../kernel/Day.ts"
import * as Plan from "../../domains/progress/Plan.ts"
import * as Sample from "../sample/sample.ts"
import { calendar, dashboardData, progressLanes, recentRates, todayHeader, todayRows } from "./selectors.ts"
import type { Data } from "./selectors.ts"
import { weekdayOf } from "../lib/derive.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const sample = Sample.data()

const data: Data = {
  preferences: sample.profile.profile.preferences,
  categories: sample.catalogue.categories,
  habits: sample.catalogue.habits,
  counts: sample.counts
}

const habit = (name: string) => required(data.habits.find((candidate) => candidate.name === name))

const row = (rows: ReturnType<typeof todayRows>, name: string) =>
  required(rows.find((candidate) => candidate.name === name))

describe("today rows", () => {
  it("an avoided habit invites a tap only while the day is clean", () => {
    const rows = todayRows(data)

    assert.strictEqual(row(rows, "No sugar").note, "Hold if you slipped")
    assert.strictEqual(row(rows, "Doomscrolling").note, "Hold to take it back")
    assert.strictEqual(row(rows, "No sugar").kind, "avoid")
    assert.strictEqual(row(rows, "No sugar").target, 0)
  })

  it("an avoided habit that keeps a streak shows how many days it has been clean", () => {
    const sugar = habit("No sugar")
    const keeping: Data = {
      ...data,
      habits: data.habits.map((candidate) =>
        candidate.id === sugar.id
          ? { ...candidate, streak: true, trackedSince: addDays(data.counts.today, -8) }
          : candidate
      ),
      counts: { ...data.counts, counts: data.counts.counts.filter((count) => count.habitId !== sugar.id) }
    }
    const fresh: Data = {
      ...keeping,
      habits: keeping.habits.map((candidate) =>
        candidate.id === sugar.id ? { ...candidate, trackedSince: data.counts.today } : candidate
      )
    }

    assert.strictEqual(row(todayRows(keeping), "No sugar").note, "9 days clean")
    assert.strictEqual(row(todayRows(fresh), "No sugar").note, "1 day clean")
  })

  it("shows each kind of habit with today's count and the right note", () => {
    const rows = todayRows(data)

    assert.deepInclude(row(rows, "Water"), { kind: "count", value: 3, target: 8, unit: "cups", done: false, due: true })
    assert.deepInclude(row(rows, "Meditate"), { done: true, due: true })
    assert.deepInclude(row(rows, "No sugar"), { done: false, due: false })
    assert.deepInclude(row(rows, "10,000 steps"), { kind: "measured", value: 6240, note: "From Apple Health" })
    assert.strictEqual(row(rows, "Stretch").note, "")
  })

  it("a streak habit shows its run once it is longer than a day, and archived habits disappear", () => {
    const meditate = habit("Meditate")
    const streaking: Data = {
      ...data,
      habits: data.habits.map((candidate) =>
        candidate.id === meditate.id ? { ...candidate } : { ...candidate, archived: candidate.name === "Stretch" }
      ),
      counts: {
        ...data.counts,
        counts: [
          ...data.counts.counts.filter((count) => count.habitId !== meditate.id),
          ...[0, -1, -2].map((offset) => ({
            habitId: meditate.id,
            day: addDays(data.counts.today, offset),
            count: Count.make(1)
          }))
        ]
      }
    }
    const rows = todayRows(streaking)

    assert.strictEqual(row(rows, "Meditate").note, "3 days in a row")
    assert.isUndefined(rows.find((candidate) => candidate.name === "Stretch"))
  })

  it("a habit done a few times a week shows only on the days it is asked for, and asks to make up a miss", () => {
    const gym = habit("Gym")
    const first = Plan.assigned(gym, weekStart(data.counts.today))[0] ?? data.counts.today
    const after = addDays(first, 1)
    const on = (today: typeof first, logged: ReadonlyArray<typeof first>): Data => ({
      ...data,
      counts: {
        ...data.counts,
        today,
        counts: [
          ...data.counts.counts.filter((count) => count.habitId !== gym.id),
          ...logged.map((day) => ({ habitId: gym.id, day, count: Count.make(1) }))
        ]
      }
    })
    const gymOn = (today: typeof first, logged: ReadonlyArray<typeof first>) =>
      todayRows(on(today, logged)).find((candidate) => candidate.id === gym.id)

    assert.strictEqual(gymOn(first, [])?.note, "0 of 3 this week")
    assert.isUndefined(gymOn(after, [first]))
    assert.strictEqual(gymOn(after, [])?.note, `Make up ${weekdayOf(first)} · 0 of 3 this week`)
  })

  it("names the day in words", () => {
    assert.deepStrictEqual(todayHeader(data), { weekday: "Sunday", date: "October 18" })
  })
})

describe("progress and dashboard", () => {
  it("lanes group habits by category and leave out avoided habits and empty categories", () => {
    const lanes = progressLanes({
      ...data,
      categories: [
        ...data.categories,
        { id: CategoryId.make("01900000-0000-7000-8000-0000000000c9"), name: CategoryName.make("Empty"), hue: "rose" }
      ]
    })
    const health = required(lanes.find((lane) => lane.name === "Health"))

    assert.isUndefined(lanes.find((lane) => lane.name === "Empty"))

    assert.notInclude(
      health.habits.map((lane) => lane.name),
      "No sugar"
    )
    assert.strictEqual(required(health.habits[0]).values.length, 183)
    assert.isUndefined(lanes.find((lane) => lane.name === "Empty"))
  })

  it("the calendar has 26 weekly labels ending this week", () => {
    const labels = calendar(data)

    assert.lengthOf(labels.weekLabels, 26)
    assert.strictEqual(labels.weekLabels.at(-1), "Oct 18")
    assert.strictEqual(labels.elapsedInWeek, 1)
  })

  it("rates are the percentage of the last four weeks a habit was done, and none before it is tracked", () => {
    const vitamins = habit("Vitamins")
    const later: Data = {
      ...data,
      habits: data.habits.map((candidate) =>
        candidate.id === vitamins.id ? { ...candidate, trackedSince: addDays(data.counts.today, 1) } : candidate
      )
    }

    assert.isAtLeast(recentRates(data).get(vitamins.id) ?? -1, 0)
    assert.isAtMost(recentRates(data).get(vitamins.id) ?? 101, 100)
    assert.isNull(recentRates(later).get(vitamins.id))
  })

  it("dashboard data carries today's state, steps from Apple Health and their goal", () => {
    const dash = dashboardData(data)
    const meditate = required(dash.habits.find((candidate) => candidate.name === "Meditate"))

    assert.isTrue(meditate.done)
    assert.strictEqual(dash.steps.at(-1), 6240)
    assert.strictEqual(dash.stepGoal, 10000)
    assert.strictEqual(dash.dateLabel, "Sunday, October 18")
  })

  it("without an Apple Health habit there are no steps and the goal defaults to 10,000", () => {
    const dash = dashboardData({
      ...data,
      habits: data.habits
        .filter((candidate) => candidate.measure !== "health")
        .map((candidate) => ({ ...candidate, weight: Weight.make(1) }))
    })

    assert.lengthOf(dash.steps, 0)
    assert.strictEqual(dash.stepGoal, 10000)
  })
})
