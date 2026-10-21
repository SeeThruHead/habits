import { Effect, Layer, Stream } from "effect"
import { RpcSerialization, RpcServer } from "effect/rpc"
import * as Authentication from "../framework/Authentication.ts"
import { EventLog } from "../framework/EventLog.ts"
import { Sync, SyncRejected } from "../framework/SyncProtocol.ts"
import { Actor } from "../kernel/Actor.ts"

const wrongStore = new SyncRejected({ reason: "WrongStore", head: 0 })

const owned = Effect.fnUntraced(function* (storeId: string) {
  const actor = yield* Actor
  if (actor.userId !== storeId) return yield* wrongStore

  return storeId
})

const Handlers = Sync.toLayer(
  Effect.gen(function* () {
    const log = yield* EventLog

    return {
      Pull: ({ storeId, after, live }) =>
        Stream.unwrap(Effect.map(owned(storeId), (store) => log.pull(store, after, live))),
      Push: Effect.fn("Sync.Push")(function* ({ storeId, batch }) {
        yield* Effect.annotateCurrentSpan("events", batch.map((event) => event.name).join(","))
        const head = yield* log.append(yield* owned(storeId), batch)

        return { head, backendId: log.backendId }
      })
    }
  })
)

export const layer = RpcServer.layerHttp({ group: Sync, path: "/sync", protocol: "http" }).pipe(
  Layer.provide([Handlers, Authentication.rpcLayer, RpcSerialization.layerNdjson])
)
