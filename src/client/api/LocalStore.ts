import type { Store } from "@livestore/livestore"
import { Context, Effect, Layer, Schema } from "effect"
import type { Stream } from "effect"
import { Stores } from "../../framework/Stores.ts"
import type { UserId } from "../../kernel/Ids.ts"

export class NotSignedIn extends Schema.TaggedError<NotSignedIn, { readonly brand: unique symbol }>()(
  "NotSignedIn",
  {}
) {}

export class LocalStore extends Context.Service<
  LocalStore,
  {
    use(userId: UserId): Effect.Effect<Store>
    readonly user: Effect.Effect<UserId, NotSignedIn>
    changes(userId: UserId): Stream.Stream<void>
    online(userId: UserId): Stream.Stream<boolean>
  }
>()("habits/client/LocalStore") {
  static readonly stores: Layer.Layer<Stores, never, LocalStore> = Layer.effect(
    Stores,
    Effect.map(LocalStore, (local) => Stores.of({ forUser: (userId) => local.use(userId) }))
  )
}
