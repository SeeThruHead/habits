import { Effect } from "effect"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "../features/account/handlers.ts"
import { createBoard, deleteBoard, listBoards, saveBoard } from "../features/dashboards/handlers.ts"
import {
  archiveHabit,
  createCategory,
  createHabit,
  listHabits,
  updateCategory,
  updateHabit
} from "../features/habits/handlers.ts"
import { getCounts, logHabit, syncEntries, undoEntry, undoLast } from "../features/log/handlers.ts"
import { disablePush, enablePush, getPushKey, sendTestNotification } from "../features/notifications/handlers.ts"
import { getProgress, sendReminder } from "../features/progress/handlers.ts"
import * as Transport from "../framework/Transport.ts"
import { Api } from "./Api.ts"
import { Tools } from "./Tools.ts"

export const RpcHandlers = Api.toLayer({
  GetProfile: getProfile.run,
  UpdatePreferences: updatePreferences.run,
  CreateApiToken: createApiToken.run,
  RevokeApiToken: revokeApiToken.run,
  CreateCategory: createCategory.run,
  UpdateCategory: updateCategory.run,
  CreateHabit: createHabit.run,
  UpdateHabit: updateHabit.run,
  ArchiveHabit: archiveHabit.run,
  ListHabits: listHabits.run,
  LogHabit: logHabit.run,
  UndoEntry: undoEntry.run,
  UndoLast: undoLast.run,
  GetCounts: getCounts.run,
  GetProgress: getProgress.run,
  ListBoards: listBoards.run,
  CreateBoard: createBoard.run,
  SaveBoard: saveBoard.run,
  DeleteBoard: deleteBoard.run,
  GetPushKey: getPushKey.run,
  EnablePush: enablePush.run,
  DisablePush: disablePush.run,
  SendTestNotification: sendTestNotification.run,
  SendReminder: sendReminder.run,
  SyncEntries: syncEntries.run
})

export const ToolHandlers = Tools.toLayer(
  Effect.all({
    GetProfile: Transport.tool(getProfile),
    UpdatePreferences: Transport.tool(updatePreferences),
    CreateCategory: Transport.tool(createCategory),
    UpdateCategory: Transport.tool(updateCategory),
    CreateHabit: Transport.tool(createHabit),
    UpdateHabit: Transport.tool(updateHabit),
    ArchiveHabit: Transport.tool(archiveHabit),
    ListHabits: Transport.tool(listHabits),
    LogHabit: Transport.tool(logHabit),
    UndoEntry: Transport.tool(undoEntry),
    UndoLast: Transport.tool(undoLast),
    GetCounts: Transport.tool(getCounts),
    GetProgress: Transport.tool(getProgress),
    ListBoards: Transport.tool(listBoards),
    CreateBoard: Transport.tool(createBoard),
    SaveBoard: Transport.tool(saveBoard),
    DeleteBoard: Transport.tool(deleteBoard),
    SendTestNotification: Transport.tool(sendTestNotification),
    SendReminder: Transport.tool(sendReminder)
  })
)
