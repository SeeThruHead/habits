import { BrowserCrypto, BrowserKeyValueStore } from "@effect/platform-browser"
import { Context, Effect, Layer, Option, Schema } from "effect"
import type { Crypto } from "effect"
import { KeyValueStore } from "effect/persistence"
import { PendingEntry } from "../../features/log/contract.ts"
import { DeviceId } from "../../kernel/Ids.ts"
import type { EntryId } from "../../kernel/Ids.ts"
import { newId } from "../../kernel/NewId.ts"
import { Data } from "../app/model.ts"

const Pending = Schema.Array(PendingEntry)

export class LocalLog extends Context.Service<
  LocalLog,
  {
    readonly deviceId: Effect.Effect<DeviceId>
    readonly pending: Effect.Effect<ReadonlyArray<PendingEntry>>
    append(entry: PendingEntry): Effect.Effect<void>
    acknowledge(ids: ReadonlyArray<EntryId>): Effect.Effect<void>
    readonly saved: Effect.Effect<Option.Option<Data>>
    save(data: Data): Effect.Effect<void>
  }
>()("habits/client/LocalLog") {
  static readonly layer: Layer.Layer<LocalLog, never, KeyValueStore.KeyValueStore | Crypto.Crypto> = Layer.effect(
    LocalLog,
    Effect.gen(function* () {
      const store = yield* KeyValueStore.KeyValueStore
      const crypto = yield* Effect.context<Crypto.Crypto>()
      const devices = KeyValueStore.toSchemaStore(store, DeviceId)
      const queue = KeyValueStore.toSchemaStore(store, Pending)
      const snapshots = KeyValueStore.toSchemaStore(store, Data)

      const deviceId = Effect.gen(function* () {
        const known = yield* devices.get("device").pipe(Effect.orElseSucceed(() => Option.none()))
        if (Option.isSome(known)) return known.value
        const created = yield* newId(DeviceId)

        yield* devices.set("device", created).pipe(Effect.orDie)

        return created
      }).pipe(Effect.provideContext(crypto))

      const pending = queue.get("pending").pipe(
        Effect.map(Option.getOrElse((): ReadonlyArray<PendingEntry> => [])),
        Effect.orElseSucceed((): ReadonlyArray<PendingEntry> => [])
      )

      const append = (entry: PendingEntry) =>
        Effect.flatMap(pending, (all) => queue.set("pending", [...all, entry])).pipe(Effect.orDie)

      const acknowledge = (ids: ReadonlyArray<EntryId>) =>
        Effect.flatMap(pending, (all) =>
          queue.set(
            "pending",
            all.filter((entry) => !ids.includes(entry.entryId))
          )
        ).pipe(Effect.orDie)

      const saved = snapshots.get("data").pipe(Effect.orElseSucceed(() => Option.none<Data>()))

      const save = (data: Data) => snapshots.set("data", data).pipe(Effect.ignore)

      return LocalLog.of({ deviceId, pending, append, acknowledge, saved, save })
    })
  )

  static readonly browser = LocalLog.layer.pipe(
    Layer.provide([BrowserKeyValueStore.layerLocalStorage, BrowserCrypto.layer])
  )
}
