import { Schema } from "effect"
import { Category } from "../../domains/catalogue/Category.ts"
import { Habit } from "../../domains/catalogue/Habit.ts"
import { Board } from "../../domains/dashboards/Board.ts"
import { ApiTokenSummary } from "../../domains/identity/ApiToken.ts"
import { Preferences } from "../../domains/identity/Preferences.ts"
import { defineMessageUnion } from "foldkit/message"
import { BoardId, HabitId } from "../../kernel/Ids.ts"
import * as Auth from "../pages/auth/update.ts"
import * as Dashboard from "../pages/dashboard/update.ts"
import * as Habits from "../pages/habits/update.ts"
import * as Progress from "../pages/progress/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Today from "../pages/today/update.ts"
import { Data, Page } from "./model.ts"
import { Counts } from "../../features/log/contract.ts"
import { Catalogue } from "../../features/habits/contract.ts"

export const Message = defineMessageUnion({
  Resized: { width: Schema.Finite },
  Loaded: { data: Data },
  SignedOut: {},
  Authenticated: {},
  Failed: { error: Schema.String },
  Hidden: {},
  Resumed: {},
  VersionChecked: {},
  TelemetryFlushed: {},
  DismissedNotice: {},
  Navigated: { page: Page, board: Schema.NullOr(BoardId) },
  GotAuth: { message: Auth.Message },
  GotToday: { message: Today.Message },
  GotProgress: { message: Progress.Message },
  GotHabits: { message: Habits.Message },
  GotSettings: { message: Settings.Message },
  GotDashboard: { message: Dashboard.Message },
  StoreChanged: { catalogue: Catalogue, counts: Counts, boards: Schema.Array(Board) },
  ConnectionChanged: { online: Schema.Boolean },
  LoadedOffline: { data: Data },
  DismissedOffline: {},
  HabitSaved: { habit: Habit },
  HabitArchived: { habitId: HabitId },
  CategoryCreated: { category: Category },
  PreferencesSaved: { preferences: Preferences },
  TokenCreated: { secret: Schema.String, token: ApiTokenSummary },
  TokenRevoked: { tokenId: Schema.String },
  BoardSaved: { board: Board }
})
export type Message = typeof Message.Type
