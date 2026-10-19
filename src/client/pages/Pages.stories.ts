import type { Meta, StoryObj } from "@storybook/html-vite"
import { Option } from "effect"
import * as Habits from "./habits/update.ts"
import * as Sample from "../sample/sample.ts"
import { appearanceOf } from "../stories/globals.ts"
import type { Globals } from "../stories/globals.ts"
import * as Programs from "../stories/programs.ts"
import { fromHabit } from "./habits/editor/draft.ts"

const meta: Meta = { title: "Pages", parameters: { layout: "centered" } }

export default meta

type Context = { readonly globals: Globals }

const editingGym = (): Habits.Model => ({
  ...Habits.initial,
  draft: Option.fromNullishOr(Sample.habits.find((habit) => habit.name === "Gym")).pipe(Option.map(fromHabit))
})

export const Today: StoryObj = { render: (_args, { globals }: Context) => Programs.today(appearanceOf(globals)) }

export const TodayAllDone: StoryObj = {
  name: "Today, all done",
  render: (_args, { globals }: Context) =>
    Programs.today(appearanceOf(globals), "phone", Sample.allDone(appearanceOf(globals)))
}

export const TodayEmpty: StoryObj = {
  name: "Today, new account",
  render: (_args, { globals }: Context) =>
    Programs.today(appearanceOf(globals), "phone", Sample.empty(appearanceOf(globals)))
}

export const Progress4Weeks: StoryObj = {
  name: "Progress, 4 weeks",
  render: (_args, { globals }: Context) =>
    Programs.progress(appearanceOf(globals), {
      weeks: 4,
      expanded: [Sample.categories[1]?.id].flatMap((id) => (id === undefined ? [] : [id]))
    })
}

export const Progress26Weeks: StoryObj = {
  name: "Progress, 26 weeks",
  render: (_args, { globals }: Context) => Programs.progress(appearanceOf(globals), { weeks: 26, expanded: [] })
}

export const HabitList: StoryObj = {
  name: "Habits",
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "phone", Habits.initial)
}

export const HabitEditor: StoryObj = {
  name: "Habit editor",
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "phone", editingGym())
}

export const HabitsEmpty: StoryObj = {
  name: "Habits, new account",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "phone", Habits.initial, Sample.empty(appearanceOf(globals)))
}

export const Settings: StoryObj = {
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone")
}

export const SignIn: StoryObj = {
  name: "Sign in",
  render: (_args, { globals }: Context) => Programs.auth(appearanceOf(globals), "login", null)
}

export const SignUpError: StoryObj = {
  name: "Sign up, username taken",
  render: (_args, { globals }: Context) =>
    Programs.auth(appearanceOf(globals), "signup", "The username shane is already taken")
}

export const DeskHabits: StoryObj = {
  name: "Desktop habits",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "wide", editingGym())
}

export const DeskSettings: StoryObj = {
  name: "Desktop settings",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "wide")
}

export const Overview: StoryObj = {
  name: "Dashboard, overview",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), 0, false)
}

export const ByTimeOfDay: StoryObj = {
  name: "Dashboard, by time of day",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), 1, false)
}

export const EditingLayout: StoryObj = {
  name: "Dashboard, editing layout",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), 0, true)
}
