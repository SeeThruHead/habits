import { Effect } from "effect";
import { createCategory, createHabit, listHabits } from "../features/habits/handlers.ts";
import { logHabit, undoEntry } from "../features/log/handlers.ts";
import * as Transport from "../framework/Transport.ts";
import { Api } from "./Api.ts";
import { Tools } from "./Tools.ts";

export const RpcHandlers = Api.toLayer({
  CreateCategory: createCategory.run,
  CreateHabit: createHabit.run,
  ListHabits: listHabits.run,
  LogHabit: logHabit.run,
  UndoEntry: undoEntry.run,
});

export const ToolHandlers = Tools.toLayer(
  Effect.all({
    CreateCategory: Transport.tool(createCategory),
    CreateHabit: Transport.tool(createHabit),
    ListHabits: Transport.tool(listHabits),
    LogHabit: Transport.tool(logHabit),
    UndoEntry: Transport.tool(undoEntry),
  }),
);
