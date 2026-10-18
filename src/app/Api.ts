import { RpcGroup } from "effect/rpc";
import { CreateCategory, CreateHabit, ListHabits } from "../features/habits/contract.ts";
import { LogHabit, UndoEntry } from "../features/log/contract.ts";

export const Api = RpcGroup.make(
  CreateCategory.rpc,
  CreateHabit.rpc,
  ListHabits.rpc,
  LogHabit.rpc,
  UndoEntry.rpc,
);
