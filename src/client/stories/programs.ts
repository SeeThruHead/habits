import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { ready } from "../app/model.ts"
import type { Data, Ready } from "../app/model.ts"
import { calendar, dashboardData, progressLanes, recentRates, todayHeader, todayRows } from "../app/selectors.ts"
import * as AuthPage from "../pages/auth/AuthPage.ts"
import * as AuthUpdate from "../pages/auth/update.ts"
import * as DashboardPage from "../pages/dashboard/DashboardPage.ts"
import * as DashboardUpdate from "../pages/dashboard/update.ts"
import * as HabitsPage from "../pages/habits/HabitsPage.ts"
import * as HabitsUpdate from "../pages/habits/update.ts"
import * as ProgressPage from "../pages/progress/ProgressPage.ts"
import * as ProgressUpdate from "../pages/progress/update.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SettingsUpdate from "../pages/settings/update.ts"
import * as TodayPage from "../pages/today/TodayPage.ts"
import * as TodayUpdate from "../pages/today/update.ts"
import * as Sample from "../sample/sample.ts"
import type { Appearance } from "../theme/themes.ts"
import { mount } from "./mount.ts"
import type { Frame } from "./mount.ts"

const selectorData = (data: Data) => ({
  preferences: data.profile.profile.preferences,
  categories: data.catalogue.categories,
  habits: data.catalogue.habits,
  counts: data.counts
})

const id = (appearance: Appearance, name: string) =>
  `${name}-${appearance.look}-${appearance.palette}-${appearance.mode}`

export const today = (appearance: Appearance, frame: Frame = "phone", data = Sample.data(appearance)) =>
  mount<TodayUpdate.Model, TodayUpdate.Message>(
    {
      Model: TodayUpdate.Model,
      model: TodayUpdate.initial,
      update: (model, message) => {
        const next = TodayUpdate.update(model, message)

        return { model: next.model, commands: next.commands ?? [] }
      },
      view: (ui, h) =>
        TodayPage.page(
          { ui, look: appearance.look, ...todayHeader(selectorData(data)), rows: todayRows(selectorData(data)) },
          h
        )
    },
    appearance,
    frame,
    id(appearance, `today-${data.catalogue.habits.length}`)
  )

export const progress = (appearance: Appearance, ui: ProgressUpdate.Model) => {
  const data = Sample.data(appearance)

  return mount<ProgressUpdate.Model, ProgressUpdate.Message>(
    {
      Model: ProgressUpdate.Model,
      model: ui,
      update: ProgressUpdate.update,
      view: (state, h) =>
        ProgressPage.page(
          {
            ui: state,
            look: appearance.look,
            ...calendar(selectorData(data)),
            categories: progressLanes(selectorData(data))
          },
          h
        )
    },
    appearance,
    "phone",
    id(appearance, `progress-${ui.weeks}`)
  )
}

const habitsProps = (data: Data, appearance: Appearance, ui: HabitsUpdate.Model) => ({
  ui,
  look: appearance.look,
  categories: data.catalogue.categories,
  habits: data.catalogue.habits,
  rates: recentRates(selectorData(data))
})

export const habits = (
  appearance: Appearance,
  frame: "phone" | "wide",
  ui: HabitsUpdate.Model,
  data = Sample.data(appearance)
) =>
  mount<HabitsUpdate.Model, HabitsUpdate.Message>(
    {
      Model: HabitsUpdate.Model,
      model: ui,
      update: (model, message) => ({
        model: HabitsUpdate.update(model, message, { ...data.catalogue, today: data.counts.today }).model
      }),
      view: (state, h) =>
        (frame === "phone" ? HabitsPage.page : HabitsPage.deskPage)(habitsProps(data, appearance, state), h)
    },
    appearance,
    frame === "phone" ? "phone" : "panel",
    id(appearance, `habits-${frame}`)
  )

export const settings = (appearance: Appearance, frame: "phone" | "wide") => {
  const data = Sample.data(appearance)

  return mount<SettingsUpdate.Model, SettingsUpdate.Message>(
    {
      Model: SettingsUpdate.Model,
      model: SettingsUpdate.initial,
      update: (model, message) => ({
        model: SettingsUpdate.update(model, message, data.profile.profile.preferences).model
      }),
      view: (ui, h) =>
        (frame === "phone" ? SettingsPage.page : SettingsPage.deskPage)(
          {
            ui,
            preferences: data.profile.profile.preferences,
            tokens: data.profile.tokens,
            displayName: data.profile.profile.displayName,
            username: data.profile.profile.username,
            origin: "https://habits.example"
          },
          h
        )
    },
    appearance,
    frame === "phone" ? "phone" : "panel",
    id(appearance, `settings-${frame}`)
  )
}

export const dashboard = (appearance: Appearance, boardIndex: number, editing: boolean) => {
  const data = Sample.data(appearance)
  const board = data.boards[boardIndex] ?? data.boards[0]
  const session: Ready = ready(data, true)

  return mount<DashboardUpdate.Model, DashboardUpdate.Message>(
    {
      Model: DashboardUpdate.Model,
      model: { ...DashboardUpdate.initial, editing },
      update: (model, message) => ({
        model: board === undefined ? model : DashboardUpdate.update(model, message, board).model
      }),
      view: (ui, h): Html =>
        board === undefined
          ? h.div([], [])
          : DashboardPage.page({ ui, look: appearance.look, board, data: dashboardData(selectorData(session.data)) }, h)
    },
    appearance,
    "panel",
    id(appearance, `dashboard-${boardIndex}-${editing}`)
  )
}

export const auth = (appearance: Appearance, mode: AuthUpdate.Mode, error: string | null) =>
  mount<AuthUpdate.Model, AuthUpdate.Message>(
    {
      Model: AuthUpdate.Model,
      model: { ...AuthUpdate.initial, mode, error: Option.fromNullishOr(error) },
      update: (model, message) => ({ model: AuthUpdate.update(model, message).model }),
      view: (ui, h: HtmlBuilder<AuthUpdate.Message>) => AuthPage.page({ ui, look: appearance.look }, h)
    },
    appearance,
    "phone",
    id(appearance, `auth-${mode}`)
  )
