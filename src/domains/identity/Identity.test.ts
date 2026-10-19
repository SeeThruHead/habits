import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Exit, Layer, Option } from "effect"
import { SqlClient } from "effect/sql"
import { at, atNow, breakTable, credentials, Infrastructure } from "../../../test/support.ts"
import { ActorResolver } from "../../framework/Authentication.ts"
import { DayCutoffHour, TimeZoneName } from "../../kernel/Day.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Identity } from "./Identity.ts"
import { IdentityRepo } from "./IdentityRepo.ts"
import { DisplayName, Password, Subject, Username } from "./Account.ts"
import { ApiTokenName } from "./ApiToken.ts"
import { MinuteOfDay, Percent } from "./Preferences.ts"
import { Passwords } from "./Passwords.ts"

const TestLayer = Layer.mergeAll(Identity.layerNoDeps, Identity.actorResolverNoDeps).pipe(
  Layer.provideMerge(IdentityRepo.layer),
  Layer.provide(Passwords.bun),
  Layer.provideMerge(Infrastructure)
)

const signedUp = Effect.gen(function* () {
  const identity = yield* Identity

  return yield* identity.signUp(credentials)
})

describe("Identity", () => {
  it.effect("provisions a user once per subject", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const claims = { subject: Subject.make("pocket-id|a"), displayName: DisplayName.make("A") }

      const first = yield* identity.provisionUser(claims)
      const second = yield* identity.provisionUser(claims)

      assert.strictEqual(first, second)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("signs up with a username and logs in with the same password", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* signedUp

      assert.strictEqual(yield* identity.logIn(credentials), userId)
      const profile = yield* identity.profile(userId)
      assert.strictEqual(profile.username, credentials.username)
      assert.strictEqual(profile.displayName, credentials.displayName)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("refuses a username that is already taken", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      yield* signedUp

      const error = yield* identity.signUp(credentials).pipe(Effect.flip)

      assert.strictEqual(error._tag, "UsernameTaken")
      assert.include(error.message, "shane")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("rejects a wrong password and an unknown username with the same error", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      yield* signedUp

      const wrong = yield* identity
        .logIn({ ...credentials, password: Password.make("not the password") })
        .pipe(Effect.flip)
      const unknown = yield* identity.logIn({ ...credentials, username: Username.make("nobody") }).pipe(Effect.flip)

      assert.strictEqual(wrong._tag, "BadCredentials")
      assert.strictEqual(unknown._tag, "BadCredentials")
      assert.strictEqual(wrong.message, unknown.message)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a session resolves to its user until it ends or expires", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const resolver = yield* ActorResolver
      const userId = yield* signedUp
      const session = yield* identity.issueSession(userId)
      const ended = yield* identity.issueSession(userId)

      assert.deepStrictEqual(yield* resolver.fromSession(session), Option.some(userId))
      yield* identity.endSession(ended)
      assert.deepStrictEqual(yield* resolver.fromSession(ended), Option.none())
      assert.deepStrictEqual(yield* resolver.fromSession("not a session"), Option.none())

      yield* at("2026-11-18T16:00:01Z")
      assert.deepStrictEqual(yield* resolver.fromSession(session), Option.none())
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a profile without a password has no username", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* identity.provisionUser({
        subject: Subject.make("pocket-id|b"),
        displayName: DisplayName.make("B")
      })

      assert.isNull((yield* identity.profile(userId)).username)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("updates only the preferences it is given and keeps them", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* signedUp

      const updated = yield* identity.updatePreferences(userId, {
        appearance: { look: "calm", palette: "dusk", mode: "dark" },
        away: true,
        awayShare: Percent.make(30),
        dayCutoffHour: DayCutoffHour.make(4),
        reminders: [{ slot: "morning", on: false, minute: MinuteOfDay.make(420) }]
      })
      const reloaded = (yield* identity.profile(userId)).preferences

      assert.deepStrictEqual(reloaded, updated)
      assert.strictEqual(reloaded.timeZone, "America/Toronto")
      assert.strictEqual(reloaded.appearance.palette, "dusk")
      assert.strictEqual(reloaded.dayCutoffHour, 4)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("today follows the user's time zone and day cutoff", () =>
    Effect.gen(function* () {
      const identity = yield* Identity
      yield* atNow
      const userId = yield* signedUp

      yield* at("2026-10-19T05:30:00Z")
      assert.strictEqual(yield* identity.today(userId), "2026-10-18")

      yield* identity.updatePreferences(userId, { dayCutoffHour: DayCutoffHour.make(0) })
      assert.strictEqual(yield* identity.today(userId), "2026-10-19")

      yield* identity.updatePreferences(userId, { timeZone: TimeZoneName.make("Asia/Tokyo") })
      const clock = yield* identity.dayClock(userId)
      assert.strictEqual(DateTime.zoneToString(clock.timeZone), "Asia/Tokyo")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("issues, lists, resolves and revokes agent tokens", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const resolver = yield* ActorResolver
      const userId = yield* signedUp

      const issued = yield* identity.issueApiToken(userId, ApiTokenName.make("Claude Code"))
      const listed = yield* identity.listApiTokens(userId)

      assert.deepStrictEqual(
        listed.map((token) => token.name),
        ["Claude Code"]
      )
      assert.deepStrictEqual(yield* resolver.fromApiToken(issued.secret), Option.some(userId))

      yield* identity.revokeApiToken(userId, issued.token.id)
      assert.deepStrictEqual(yield* resolver.fromApiToken(issued.secret), Option.none())
      assert.lengthOf(yield* identity.listApiTokens(userId), 0)

      const again = yield* identity.revokeApiToken(userId, issued.token.id).pipe(Effect.flip)
      assert.strictEqual(again._tag, "ApiTokenNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("dies when the actor has no user row", () =>
    Effect.gen(function* () {
      const identity = yield* Identity
      const exit = yield* identity.profile(UserId.make("01900000-0000-7000-8000-000000000000")).pipe(Effect.exit)

      assert.isTrue(Exit.isFailure(exit))
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("old settings rows without every field decode with defaults", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const sql = yield* SqlClient.SqlClient
      const userId = yield* signedUp

      yield* sql`UPDATE identity_users SET settings = '{}' WHERE id = ${userId}`
      const preferences = (yield* identity.profile(userId)).preferences

      assert.strictEqual(preferences.appearance.look, "soft")
      assert.strictEqual(preferences.awayShare, 20)
      assert.lengthOf(preferences.reminders, 3)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("repository failures surface as defects", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* breakTable("identity_passwords")

      const exit = yield* signedUp.pipe(Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
    }).pipe(Effect.provide(TestLayer))
  )
})
