import { Context, Effect, Layer, Schema } from "effect"
import { PasswordHash } from "./Account.ts"
import type { Password } from "./Account.ts"

export class Passwords extends Context.Service<
  Passwords,
  {
    hash(password: Password): Effect.Effect<PasswordHash>
    verify(password: Password, hash: PasswordHash): Effect.Effect<boolean>
  }
>()("habits/domains/identity/Passwords") {
  static readonly bun: Layer.Layer<Passwords> = Layer.succeed(
    Passwords,
    Passwords.of({
      hash: Effect.fn("Passwords.hash")(function* (password: Password) {
        const hashed = yield* Effect.promise(() => Bun.password.hash(password, { algorithm: "argon2id" }))

        return yield* Schema.decodeEffect(PasswordHash)(hashed).pipe(Effect.orDie)
      }),
      verify: Effect.fn("Passwords.verify")(function* (password: Password, hash: PasswordHash) {
        return yield* Effect.promise(() => Bun.password.verify(password, hash))
      })
    })
  )
}
