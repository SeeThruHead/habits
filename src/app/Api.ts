import { RpcGroup } from "effect/rpc"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "../features/account/contract.ts"
import { CreateBoard, DeleteBoard, ListBoards, SaveBoard } from "../features/dashboards/contract.ts"
import {
  ArchiveHabit,
  CreateCategory,
  CreateHabit,
  ListHabits,
  UpdateCategory,
  UpdateHabit
} from "../features/habits/contract.ts"
import { GetCounts, LogHabit, SyncEntries, UndoEntry, UndoLast } from "../features/log/contract.ts"
import { DisablePush, EnablePush, GetPushKey, SendTestNotification } from "../features/notifications/contract.ts"
import { GetProgress, SendReminder } from "../features/progress/contract.ts"

export const Api = RpcGroup.make(
  GetProfile.rpc,
  UpdatePreferences.rpc,
  CreateApiToken.rpc,
  RevokeApiToken.rpc,
  CreateCategory.rpc,
  UpdateCategory.rpc,
  CreateHabit.rpc,
  UpdateHabit.rpc,
  ArchiveHabit.rpc,
  ListHabits.rpc,
  LogHabit.rpc,
  UndoEntry.rpc,
  UndoLast.rpc,
  GetCounts.rpc,
  GetProgress.rpc,
  ListBoards.rpc,
  CreateBoard.rpc,
  SaveBoard.rpc,
  DeleteBoard.rpc,
  GetPushKey.rpc,
  EnablePush.rpc,
  DisablePush.rpc,
  SendTestNotification.rpc,
  SendReminder.rpc,
  SyncEntries.rpc
)
