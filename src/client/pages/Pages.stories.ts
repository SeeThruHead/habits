import type { Meta, StoryObj } from "@storybook/html-vite"
import * as Sample from "../sample/sample.ts"
import { appearanceOf } from "../stories/globals.ts"
import type { Globals } from "../stories/globals.ts"
import * as Programs from "../stories/programs.ts"

const meta: Meta = { title: "Pages", parameters: { layout: "centered" } }

export default meta

type Context = { readonly globals: Globals }

export const Today: StoryObj = { render: (_args, { globals }: Context) => Programs.today(appearanceOf(globals)) }

export const TodayAllDone: StoryObj = {
  name: "Today, all done",
  render: (_args, { globals }: Context) => Programs.today(appearanceOf(globals), "phone", Sample.doneRows)
}

export const Progress4Weeks: StoryObj = {
  name: "Progress, 4 weeks",
  render: (_args, { globals }: Context) => Programs.progress(appearanceOf(globals), 4, ["health"])
}

export const Progress26Weeks: StoryObj = {
  name: "Progress, 26 weeks",
  render: (_args, { globals }: Context) => Programs.progress(appearanceOf(globals), 26, ["fitness"])
}

export const Habits: StoryObj = {
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "phone", false)
}

export const HabitEditor: StoryObj = {
  name: "Habit editor",
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "phone", true)
}

export const Settings: StoryObj = {
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone")
}

export const DeskHabits: StoryObj = {
  name: "Desktop habits",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "wide", true)
}

export const DeskSettings: StoryObj = {
  name: "Desktop settings",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "wide")
}

export const DashboardEditing: StoryObj = {
  name: "Dashboard, editing layout",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), "overview", true)
}
