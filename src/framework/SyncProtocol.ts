import { LiveStoreEvent } from "@livestore/common/schema"
import { Schema } from "effect"
import { Rpc, RpcGroup } from "effect/rpc"
import { Authenticated } from "./Auth.ts"

export const Batch = Schema.Array(LiveStoreEvent.Global.Encoded)

export class SyncRejected extends Schema.TaggedError<SyncRejected, { readonly brand: unique symbol }>()(
  "SyncRejected",
  { reason: Schema.Literals(["ServerAhead", "BadBatch", "WrongStore", "Behind"]), head: Schema.Int }
) {}

export const Page = Schema.Struct({ batch: Batch, remaining: Schema.Int, backendId: Schema.String })

export const Pull = Rpc.make("Pull", {
  payload: { storeId: Schema.String, after: Schema.Int, live: Schema.Boolean },
  success: Page,
  error: SyncRejected,
  stream: true
}).middleware(Authenticated)

export const Push = Rpc.make("Push", {
  payload: { storeId: Schema.String, batch: Batch },
  success: Schema.Struct({ head: Schema.Int, backendId: Schema.String }),
  error: SyncRejected
}).middleware(Authenticated)

export const Sync = RpcGroup.make(Pull, Push)
