import { Context } from "effect";
import type { UserId } from "./Ids.ts";

export class Actor extends Context.Service<
  Actor,
  {
    readonly userId: UserId;
  }
>()("habits/kernel/Actor") {}
