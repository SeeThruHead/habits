import { Effect } from "effect"
import { Dashboards } from "../../domains/dashboards/Dashboards.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import type { LogIn, SignUp } from "../../domains/identity/Identity.ts"
import type { DisplayName, Subject } from "../../domains/identity/Account.ts"
import * as Handler from "../../framework/Handler.ts"

export const signUp = Effect.fn("Account.signUp")(function* (input: SignUp) {
  const identity = yield* Identity
  const dashboards = yield* Dashboards

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.signUp(input)
      yield* dashboards.seedDefaults(userId)

      return yield* identity.issueSession(userId)
    })
  )
})

export const logIn = Effect.fn("Account.logIn")(function* (input: LogIn) {
  const identity = yield* Identity

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.logIn(input)

      return yield* identity.issueSession(userId)
    })
  )
})

export const oidcLogin = Effect.fn("Account.oidcLogin")(function* (input: {
  readonly subject: Subject
  readonly displayName: DisplayName
}) {
  const identity = yield* Identity
  const dashboards = yield* Dashboards

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.provisionUser(input)
      yield* dashboards.seedDefaults(userId)
      return yield* identity.issueSession(userId)
    })
  )
})

export const logOut = Effect.fn("Account.logOut")(function* (token: string) {
  const identity = yield* Identity

  yield* Handler.transaction(identity.endSession(token))
})
