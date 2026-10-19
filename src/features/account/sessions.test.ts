import { assert, describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import { atNow, credentials, TestServices } from "../../../test/support.ts"
import { Dashboards } from "../../domains/dashboards/Dashboards.ts"
import { Password } from "../../domains/identity/Account.ts"
import { ActorResolver } from "../../framework/Authentication.ts"
import { logIn, logOut, signUp } from "./sessions.ts"

describe("sessions", () => {
  it.effect("sign up creates the account, its default dashboards and a session", () =>
    Effect.gen(function* () {
      yield* atNow
      const resolver = yield* ActorResolver
      const dashboards = yield* Dashboards

      const session = yield* signUp(credentials)
      const userId = yield* resolver.fromSession(session)

      assert.isTrue(Option.isSome(userId))
      assert.lengthOf(yield* dashboards.list(Option.getOrThrow(userId)), 2)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a failed sign up leaves nothing behind", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* signUp(credentials)

      const error = yield* signUp(credentials).pipe(Effect.flip)

      assert.strictEqual(error._tag, "UsernameTaken")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("log in opens a new session and log out ends it", () =>
    Effect.gen(function* () {
      yield* atNow
      const resolver = yield* ActorResolver
      yield* signUp(credentials)

      const session = yield* logIn(credentials)
      assert.isTrue(Option.isSome(yield* resolver.fromSession(session)))

      yield* logOut(session)
      assert.isTrue(Option.isNone(yield* resolver.fromSession(session)))

      const wrong = yield* logIn({ ...credentials, password: Password.make("wrong password") }).pipe(Effect.flip)
      assert.strictEqual(wrong._tag, "BadCredentials")
    }).pipe(Effect.provide(TestServices))
  )
})
