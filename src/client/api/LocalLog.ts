import { BrowserCrypto, BrowserKeyValueStore } from "@effect/platform-browser"
import { Context, Effect, Layer, Option } from "effect"
import type { Crypto } from "effect"
import { KeyValueStore } from "effect/persistence"
import { ProfileView } from "../../features/account/contract.ts"
import { DeviceId } from "../../kernel/Ids.ts"
import { newId } from "../../kernel/NewId.ts"

export class LocalLog extends Context.Service<
  LocalLog,
  {
    readonly deviceId: Effect.Effect<DeviceId>
    readonly profile: Effect.Effect<Option.Option<ProfileView>>
    saveProfile(profile: ProfileView): Effect.Effect<void>
  }
>()("habits/client/LocalLog") {
  static readonly layer: Layer.Layer<LocalLog, never, KeyValueStore.KeyValueStore | Crypto.Crypto> = Layer.effect(
    LocalLog,
    Effect.gen(function* () {
      const store = yield* KeyValueStore.KeyValueStore
      const crypto = yield* Effect.context<Crypto.Crypto>()
      const devices = KeyValueStore.toSchemaStore(store, DeviceId)
      const profiles = KeyValueStore.toSchemaStore(store, ProfileView)

      const deviceId = Effect.gen(function* () {
        const known = yield* devices.get("device").pipe(Effect.orElseSucceed(() => Option.none()))
        if (Option.isSome(known)) return known.value
        const created = yield* newId(DeviceId)

        yield* devices.set("device", created).pipe(Effect.orDie)

        return created
      }).pipe(Effect.provideContext(crypto))

      const profile = profiles.get("profile").pipe(Effect.orElseSucceed(() => Option.none<ProfileView>()))

      const saveProfile = (view: ProfileView) => profiles.set("profile", view).pipe(Effect.ignore)

      return LocalLog.of({ deviceId, profile, saveProfile })
    })
  )

  static readonly browser = LocalLog.layer.pipe(
    Layer.provide([BrowserKeyValueStore.layerLocalStorage, BrowserCrypto.layer])
  )
}
