import { assert, describe, it } from "@effect/vitest"
import { Count } from "../../domains/tracking/DayCount.ts"
import { CategoryName } from "../../domains/catalogue/Category.ts"
import { Weight } from "../../domains/catalogue/Habit.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { addDays } from "../../kernel/Day.ts"
import * as Sample from "../sample/sample.ts"
import { calendar, dashboardData, progressLanes, recentRates, todayHeader, todayRows } from "./selectors.ts"
import type { Data } from "./selectors.ts"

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

    assert.strictEqual(row(rows, "No sugar").note, "Tap if you slipped")
    assert.strictEqual(row(rows, "Doomscrolling").note, "")
    assert.strictEqual(row(rows, "No sugar").kind, "avoid")
    assert.strictEqual(row(rows, "No sugar").target, 0)
  })

  it("shows each kind of habit with today's count and the right note", () => {
    const rows = todayRows(data)

    assert.deepInclude(row(rows, "Water"), { kind: "count", value: 3, target: 8, unit: "cups" })
    assert.deepInclude(row(rows, "10,000 steps"), { kind: "measured", value: 6240, note: "From Apple Health" })
    assert.include(row(rows, "Laundry").note, "of 1 this week")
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

  it("a habit with rest days rests the day after it is done", () => {
    const gym = habit("Gym")
    const rested: Data = {
      ...data,
      counts: {
        ...data.counts,
        counts: [
          ...data.counts.counts.filter((count) => count.habitId !== gym.id),
          { habitId: gym.id, day: addDays(data.counts.today, -1), count: Count.make(1) }
        ]
      }
    }

    assert.isTrue(row(todayRows(rested), "Gym").resting)
    assert.include(row(todayRows(rested), "Gym").note, "Rest day")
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

  it("rates are the share of the last four weeks a habit was done", () => {
    const rates = recentRates(data)

    assert.isAtLeast(rates.get(habit("Vitamins").id) ?? -1, 0)
    assert.isAtMost(rates.get(habit("Vitamins").id) ?? 2, 1)
  })

  it("dashboard data carries today's state, steps from Apple Health and their goal", () => {
    const dash = dashboardData(data)
    const meditate = required(dash.habits.find((candidate) => candidate.name === "Meditate"))

    assert.isTrue(meditate.doneToday)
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
