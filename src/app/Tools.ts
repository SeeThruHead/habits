import { Toolkit } from "effect/ai";
import { CreateCategory, CreateHabit, ListHabits } from "../features/habits/contract.ts";
import { LogHabit, UndoEntry } from "../features/log/contract.ts";

export const Tools = Toolkit.make(
  CreateCategory.tool,
  CreateHabit.tool,
  ListHabits.tool,
  LogHabit.tool,
  UndoEntry.tool,
);
