import * as DeskApp from "../app/DeskApp.ts"
import * as PhoneApp from "../app/PhoneApp.ts"
import * as Dashboard from "../pages/dashboard/DashboardPage.ts"
import * as Habits from "../pages/habits/HabitsPage.ts"
import * as Progress from "../pages/progress/ProgressPage.ts"
import * as Settings from "../pages/settings/SettingsPage.ts"
import * as Today from "../pages/today/TodayPage.ts"
import * as Sample from "../sample/sample.ts"
import type { Weeks } from "../lib/range.ts"
import type { Appearance } from "../theme/themes.ts"
import { mount } from "./mount.ts"
import type { Frame } from "./mount.ts"

export const today = (appearance: Appearance, frame: Frame = "phone", rows = Sample.rows) =>
  mount(
    { Model: Today.Model, model: Sample.today(appearance.look, rows), update: Today.update, view: Today.page },
    appearance,
    frame,
    `today-${rows === Sample.rows ? "sample" : "done"}`
  )

export const progress = (appearance: Appearance, weeks: Weeks, expanded: ReadonlyArray<string>) =>
  mount(
    {
      Model: Progress.Model,
      model: Sample.progress(appearance.look, weeks, expanded),
      update: Progress.update,
      view: Progress.page
    },
    appearance,
    "phone",
    `progress-${weeks}`
  )

export const habits = (appearance: Appearance, frame: "phone" | "wide", editing: boolean) => {
  const base = Sample.habits(appearance.look)
  const model = editing ? Habits.update(base, Habits.Message.OpenedHabit({ id: "gym" })).model : base

  return mount(
    { Model: Habits.Model, model, update: Habits.update, view: frame === "phone" ? Habits.page : Habits.deskPage },
    appearance,
    frame === "phone" ? "phone" : "panel",
    `habits-${frame}-${editing ? "edit" : "list"}`
  )
}

export const settings = (appearance: Appearance, frame: "phone" | "wide") =>
  mount(
    {
      Model: Settings.Model,
      model: Sample.settings(appearance),
      update: Settings.update,
      view: frame === "phone" ? Settings.page : Settings.deskPage
    },
    appearance,
    frame === "phone" ? "phone" : "panel",
    `settings-${frame}`
  )

export const dashboard = (appearance: Appearance, board: string, editing: boolean) =>
  mount(
    {
      Model: Dashboard.Model,
      model: { ...Sample.dashboard(appearance.look, board), editing },
      update: Dashboard.update,
      view: Dashboard.page
    },
    appearance,
    "panel",
    `dashboard-${board}-${editing ? "edit" : "view"}`
  )

export const phoneApp = (appearance: Appearance, frame: Frame = "phone") =>
  mount(
    { Model: PhoneApp.Model, model: Sample.phoneApp(appearance), update: PhoneApp.update, view: PhoneApp.view },
    appearance,
    frame,
    "phone-app"
  )

export const deskApp = (appearance: Appearance, board = "overview") =>
  mount(
    { Model: DeskApp.Model, model: Sample.deskApp(appearance, board), update: DeskApp.update, view: DeskApp.view },
    appearance,
    "wide",
    `desk-app-${board}`
  )
