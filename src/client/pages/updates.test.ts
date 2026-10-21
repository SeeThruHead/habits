import { HabitName } from "../../domains/catalogue/Habit.ts"
import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Auth from "./auth/update.ts"
import * as Habits from "./habits/update.ts"
import * as Editor from "./habits/editor/draft.ts"
import * as Dashboard from "./dashboard/update.ts"
import * as Settings from "./settings/update.ts"
import * as Progress from "./progress/update.ts"
import * as Today from "./today/update.ts"
import { categories, habits, boards, data, today } from "../sample/sample.ts"
import { TileKey, TileRef } from "../../domains/dashboards/Board.ts"
import { defaultPreferences } from "../../domains/identity/Preferences.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const habit = required(habits[0])
const category = required(categories[0])
const other = required(habits[1])
const context = { habits, categories, today }
const draftOf = (model: Habits.Model) => Option.getOrThrow(model.draft)
const categoryOf = (model: Habits.Model) => Option.getOrThrow(model.category)

describe("sign in form", () => {
  it("validates credentials, normalizes submitted names, and prevents duplicate submission", () => {
    expect(Option.getOrThrow(Auth.update(Auth.initial, Auth.Message.Submitted()).model.error)).toBe("Enter a username")
    const username = Auth.update(Auth.initial, Auth.Message.ChangedUsername({ value: " SHANE " })).model
    expect(Option.getOrThrow(Auth.update(username, Auth.Message.Submitted()).model.error)).toBe("Enter a password")
    const password = Auth.update(username, Auth.Message.ChangedPassword({ value: " secret " })).model
    const login = Auth.update(password, Auth.Message.Submitted())
    expect(login.outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "login", username: "shane", password: " secret ", displayName: "" })
    )
    expect(login.model.busy).toBe(true)
    expect(Auth.update(login.model, Auth.Message.Submitted())).toEqual({ model: login.model })
    const signup = Auth.update(password, Auth.Message.ChoseMode({ mode: "signup" })).model
    expect(Option.getOrThrow(Auth.update(signup, Auth.Message.Submitted()).model.error)).toBe("Enter your name")
    const named = Auth.update(signup, Auth.Message.ChangedDisplayName({ value: " Shane " })).model
    expect(Auth.update(named, Auth.Message.Submitted()).outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "signup", username: "shane", password: " secret ", displayName: "Shane" })
    )
    const failed = Auth.update(login.model, Auth.Message.Failed({ error: "Denied" })).model
    expect(failed.busy).toBe(false)
    expect(Option.getOrThrow(failed.error)).toBe("Denied")
    expect(Option.isNone(Auth.update(failed, Auth.Message.ChangedUsername({ value: "other" })).model.error)).toBe(true)
  })
})

describe("habit editor lifecycle", () => {
  it("opens known habits, rejects missing ones, validates and saves edits", () => {
    expect(
      Option.isNone(
        Habits.update(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id }), { habits: [], categories, today })
          .model.draft
      )
    ).toBe(true)
    const opened = Habits.update(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id }), context).model
    expect(draftOf(opened).habitId).toBe(habit.id)
    const edited = Habits.update(
      opened,
      Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: " Walk " }) }),
      context
    ).model
    const saved = Habits.update(edited, Habits.Message.Saved(), context)
    expect(saved.outMessage).toEqual(
      Habits.OutMessage.UpdateHabit({ habitId: habit.id, patch: { name: HabitName.make("Walk") } })
    )
    expect(Habits.update(opened, Habits.Message.Saved(), context).outMessage).toBeUndefined()
    const unknownOriginal = { ...opened, draft: Option.map(opened.draft, (draft) => ({ ...draft, original: null })) }
    expect(Habits.update(unknownOriginal, Habits.Message.Saved(), context).outMessage).toMatchObject({
      _tag: "UpdateHabit",
      patch: { name: habit.name, weight: habit.weight }
    })
    const named = Habits.update(
      Habits.update(Habits.initial, Habits.Message.StartedNew(), context).model,
      Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: "Run" }) }),
      context
    ).model
    expect(Habits.update(named, Habits.Message.Saved(), context).outMessage).toMatchObject({
      _tag: "CreateHabit",
      config: { name: "Run" }
    })
    expect(Option.isNone(saved.model.draft)).toBe(true)
    expect(Habits.update(Habits.initial, Habits.Message.Saved(), context)).toEqual({ model: Habits.initial })
    const fresh = Habits.update(Habits.initial, Habits.Message.StartedNew(), context).model
    expect(draftOf(Habits.update(fresh, Habits.Message.Saved(), context).model).error).toBe("Give the habit a name")
    expect(Option.isNone(Habits.update(fresh, Habits.Message.Cancelled(), context).model.draft)).toBe(true)
    expect(Habits.update(opened, Habits.Message.Archived(), context).outMessage).toEqual(
      Habits.OutMessage.ArchiveHabit({ habitId: habit.id })
    )
    expect(Habits.update(fresh, Habits.Message.Archived(), context).outMessage).toBeUndefined()
    expect(Habits.update(Habits.initial, Habits.Message.Archived(), context).outMessage).toBeUndefined()
    const logged = Habits.update(opened, Habits.Message.LoggedToday(), context)
    expect(logged.outMessage).toEqual(Habits.OutMessage.LogToday({ habitId: habit.id }))
    expect(Option.isNone(logged.model.draft)).toBe(true)
    expect(Habits.update(fresh, Habits.Message.LoggedToday(), context).outMessage).toBeUndefined()
    expect(
      Habits.update(
        Habits.initial,
        Habits.Message.GotEditor({ message: Editor.Message.ChangedName({ name: "ignored" }) }),
        context
      ).model
    ).toEqual(Habits.initial)
  })
  it("validates category names, preserves selected categories, and selects the first new one", () => {
    expect(Habits.update(Habits.initial, Habits.Message.SavedCategory(), context)).toEqual({ model: Habits.initial })
    const started = Habits.update(Habits.initial, Habits.Message.StartedCategory(), context).model
    const invalid = Habits.update(started, Habits.Message.SavedCategory(), context).model
    expect(categoryOf(invalid).error).toBe("Give the category a name up to 80 characters")
    const named = Habits.update(invalid, Habits.Message.ChangedCategoryName({ name: " Health " }), context).model
    expect(categoryOf(named).error).toBeNull()
    const colored = Habits.update(named, Habits.Message.ChoseCategoryHue({ hue: "clay" }), context).model
    expect(Habits.update(colored, Habits.Message.SavedCategory(), context).outMessage).toMatchObject({
      _tag: "CreateCategory",
      fields: { name: "Health", hue: "clay" }
    })
    expect(Option.isNone(Habits.update(colored, Habits.Message.CancelledCategory(), context).model.category)).toBe(true)
    const empty = Habits.update(Habits.initial, Habits.Message.StartedNew(), {
      habits: [],
      categories: [],
      today
    }).model
    const added = Habits.Message.CategoryAdded({ id: category.id, hue: category.hue })
    expect(draftOf(Habits.update(empty, added, context).model).categoryId).toBe(category.id)
    const existing = Habits.update(Habits.initial, Habits.Message.OpenedHabit({ id: habit.id }), context).model
    expect(draftOf(Habits.update(existing, added, context).model).categoryId).toBe(habit.categoryId)
    expect(Habits.update(Habits.initial, added, context).model).toEqual(Habits.initial)
  })
})

describe("dashboard arrangement", () => {
  const board = required(boards[0])
  it("moves tiles within bounds, preserves absent keys, and creates unique keys", () => {
    const tiles = board.tiles
    const first = required(tiles[0])
    expect(Dashboard.moved(tiles, first.key, 999).at(-1)).toEqual(first)
    expect(Dashboard.moved(tiles, required(tiles.at(-1)).key, -999)[0]).toEqual(tiles.at(-1))
    expect(Dashboard.moved(tiles, TileKey.make("missing"), 1)).toBe(tiles)
    expect(Dashboard.freshKey([{ ...first, key: TileKey.make("score-1") }], "score", TileRef.make(""))).toBe("score-2")
    expect(Dashboard.freshKey([], "slot", TileRef.make("morning"))).toBe("slot-morning-1")
  })
  it("edits views, persists arrangement, and translates today toggles", () => {
    const update = (message: Dashboard.Message, model = Dashboard.initial) => Dashboard.update(model, message, board)
    expect(update(Dashboard.Message.ChoseWeeks({ weeks: 26 })).model.weeks).toBe(26)
    expect(update(Dashboard.Message.ToggledAdding()).model.adding).toBe(true)
    expect(update(Dashboard.Message.ToggledEditing(), { ...Dashboard.initial, adding: true }).model).toMatchObject({
      editing: true,
      adding: false
    })
    const key = required(board.tiles[0]).key
    const removed = update(Dashboard.Message.RemovedTile({ key }))
    expect(removed.outMessage).toMatchObject({ board: { tiles: board.tiles.filter((tile) => tile.key !== key) } })
    const resized = update(Dashboard.Message.ResizedTile({ key }))
    expect(resized.outMessage).toMatchObject({
      board: { tiles: [{ ...board.tiles[0], span: 12 }, ...board.tiles.slice(1)] }
    })
    expect(update(Dashboard.Message.MovedTile({ key, by: 1 })).outMessage).toMatchObject({
      board: { tiles: Dashboard.moved(board.tiles, key, 1) }
    })
    expect(
      update(Dashboard.Message.AddedTile({ kind: "slot", ref: TileRef.make("evening") })).outMessage
    ).toMatchObject({
      board: { tiles: [...board.tiles, { key: "slot-evening-1", kind: "slot", ref: "evening", span: 4 }] }
    })
    expect(update(Dashboard.Message.ToggledToday({ id: habit.id, done: false })).outMessage).toEqual(
      Dashboard.OutMessage.Logged({ id: habit.id })
    )
    expect(update(Dashboard.Message.ToggledToday({ id: habit.id, done: true })).outMessage).toEqual(
      Dashboard.OutMessage.Undone({ id: habit.id })
    )
  })
})

const patchFor = (message: Settings.Message) =>
  Settings.update(Settings.initial, message, defaultPreferences).outMessage

const settingsAfter = (model: Settings.Model, message: Settings.Message) =>
  Settings.update(model, message, defaultPreferences)

describe("preferences and progress", () => {
  it("expands categories independently and switches chart range", () => {
    const second = required(categories[1]).id
    const expanded = { ...Progress.initial, expanded: [category.id, second] }
    expect(
      Progress.update(Progress.initial, Progress.Message.ToggledCategory({ id: category.id })).model.expanded
    ).toEqual([category.id])
    expect(Progress.update(expanded, Progress.Message.ToggledCategory({ id: category.id })).model.expanded).toEqual([
      second
    ])
    expect(Progress.update(expanded, Progress.Message.ChoseWeeks({ weeks: 12 })).model.weeks).toBe(12)
  })
  it("emits preference patches while preserving other settings and enforcing bounds", () => {
    expect(patchFor(Settings.Message.ChoseLook({ look: "calm" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, look: "calm" } }
    })
    expect(patchFor(Settings.Message.ChosePalette({ palette: "dusk" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, palette: "dusk" } }
    })
    expect(patchFor(Settings.Message.ChoseMode({ mode: "dark" }))).toMatchObject({
      patch: { appearance: { ...defaultPreferences.appearance, mode: "dark" } }
    })
    expect(patchFor(Settings.Message.SteppedCutoff({ by: 100 }))).toMatchObject({ patch: { dayCutoffHour: 6 } })
    expect(patchFor(Settings.Message.SteppedCutoff({ by: -100 }))).toMatchObject({ patch: { dayCutoffHour: 0 } })
    expect(patchFor(Settings.Message.ToggledAway())).toMatchObject({ patch: { away: !defaultPreferences.away } })
    expect(patchFor(Settings.Message.SteppedAwayShare({ by: 200 }))).toMatchObject({ patch: { awayShare: 100 } })
    expect(patchFor(Settings.Message.SteppedAwayShare({ by: -200 }))).toMatchObject({ patch: { awayShare: 0 } })
    const reminder = required(defaultPreferences.reminders[0])
    expect(patchFor(Settings.Message.ToggledReminder({ slot: reminder.slot }))).toMatchObject({
      patch: { reminders: [{ ...reminder, on: !reminder.on }, ...defaultPreferences.reminders.slice(1)] }
    })
    expect(patchFor(Settings.Message.SteppedReminder({ slot: reminder.slot, by: -9999 }))).toMatchObject({
      patch: { reminders: [{ ...reminder, minute: 300 }, ...defaultPreferences.reminders.slice(1)] }
    })
    expect(patchFor(Settings.Message.SteppedReminder({ slot: reminder.slot, by: 9999 }))).toMatchObject({
      patch: { reminders: [{ ...reminder, minute: 1380 }, ...defaultPreferences.reminders.slice(1)] }
    })
  })
  it("requires a token name and only exposes a newly received secret until dismissed", () => {
    const invalid = settingsAfter(Settings.initial, Settings.Message.CreatedToken()).model
    expect(Option.isSome(invalid.error)).toBe(true)
    const named = settingsAfter(invalid, Settings.Message.ChangedTokenName({ name: " Agent " })).model
    expect(Option.isNone(named.error)).toBe(true)
    const created = settingsAfter(named, Settings.Message.CreatedToken())
    expect(created.outMessage).toMatchObject({ _tag: "CreateToken", name: "Agent" })
    expect(created.model.tokenName).toBe("")
    const received = settingsAfter(created.model, Settings.Message.ReceivedSecret({ secret: "secret" })).model
    expect(Option.getOrThrow(received.secret)).toBe("secret")
    expect(Option.isNone(settingsAfter(received, Settings.Message.DismissedSecret()).model.secret)).toBe(true)
    const id = required(data().profile.tokens[0]).id
    expect(settingsAfter(named, Settings.Message.RevokedToken({ id })).outMessage).toEqual(
      Settings.OutMessage.RevokeToken({ id })
    )
    expect(settingsAfter(named, Settings.Message.PressedLogOut()).outMessage).toEqual(Settings.OutMessage.LogOut())
  })
  it("turning notifications on or off shows a check until the browser answers, and a test shows its outcome", () => {
    const early = settingsAfter(Settings.initial, Settings.Message.PressedEnablePush())
    expect(early.outMessage).toBeUndefined()
    expect(Option.getOrThrow(early.model.pushNote)).toMatch(/Still checking/)
    const checked = settingsAfter(Settings.initial, Settings.Message.GotPushCheck({ state: "off", key: "BKey" })).model
    expect(checked.push).toBe("off")
    const enabling = settingsAfter(checked, Settings.Message.PressedEnablePush())
    expect(enabling.model.push).toBe("checking")
    expect(enabling.outMessage).toEqual(Settings.OutMessage.EnablePush({ key: "BKey" }))
    const on = settingsAfter(enabling.model, Settings.Message.GotPushState({ state: "on", note: Option.none() })).model
    expect(on.push).toBe("on")
    const testing = settingsAfter(on, Settings.Message.PressedTestPush())
    expect(testing.outMessage).toEqual(Settings.OutMessage.SendTestPush())
    expect(Option.getOrThrow(testing.model.pushNote)).toBe("Sending…")
    const sent = settingsAfter(testing.model, Settings.Message.GotPushNote({ note: "Sent" })).model
    expect(sent.push).toBe("on")
    expect(Option.getOrThrow(sent.pushNote)).toBe("Sent")
    const disabling = settingsAfter(testing.model, Settings.Message.PressedDisablePush())
    expect(disabling.outMessage).toEqual(Settings.OutMessage.DisablePush())
    expect(Option.isNone(disabling.model.pushNote)).toBe(true)
  })
})

const keyOutcomes: { readonly [key: string]: Today.OutMessage | undefined } = {
  Enter: Today.OutMessage.Logged({ id: habit.id }),
  " ": Today.OutMessage.Logged({ id: habit.id }),
  Backspace: Today.OutMessage.Undone({ id: habit.id }),
  Delete: Today.OutMessage.Undone({ id: habit.id }),
  Escape: undefined
}

describe("today gestures", () => {
  const id = habit.id
  const press = Today.update(Today.initial, Today.Message.PressedRow({ id, at: 10, x: 0, y: 0, avoid: false }))
  it("distinguishes taps, holds, cancelled presses, and stale timer callbacks", () => {
    expect(Today.isHolding(press.model, id)).toBe(true)
    expect(Today.isHolding(press.model, other.id)).toBe(false)
    expect(Today.update(press.model, Today.Message.ReleasedRow({ id })).outMessage).toBeUndefined()
    expect(Today.update(press.model, Today.Message.TappedRow({ id, avoid: false })).outMessage).toEqual(
      Today.OutMessage.Logged({ id })
    )
    expect(Today.update(Today.initial, Today.Message.ReleasedRow({ id })).outMessage).toBeUndefined()
    expect(Today.update(press.model, Today.Message.HeldRow({ id, startedAt: 9 })).model).toBe(press.model)
    expect(Today.update(press.model, Today.Message.HeldRow({ id: other.id, startedAt: 10 })).model).toBe(press.model)
    const held = Today.update(press.model, Today.Message.HeldRow({ id, startedAt: 10 }))
    expect(held.outMessage).toEqual(Today.OutMessage.Undone({ id }))
    expect(Today.isHolding(held.model, id)).toBe(false)
    expect(Today.update(held.model, Today.Message.HeldRow({ id, startedAt: 10 })).outMessage).toBeUndefined()
    expect(Today.update(held.model, Today.Message.ReleasedRow({ id })).outMessage).toBeUndefined()
    expect(Today.isPressing(Today.update(press.model, Today.Message.LeftRow({ id })).model)).toBe(false)
    expect(Today.update(held.model, Today.Message.LeftRow({ id })).model).toBe(held.model)
    expect(Today.update(Today.initial, Today.Message.PressedAddHabit()).outMessage).toEqual(Today.OutMessage.AddHabit())
  })
  it.each(["Enter", " ", "Backspace", "Delete", "Escape"])("supports keyboard %s", (key) => {
    const result = Today.update(Today.initial, Today.Message.KeyedRow({ id, key, avoid: false }))
    expect(result.outMessage).toEqual(keyOutcomes[key])
  })
})
