import { Today } from "../../kernel/Today.ts"
import { Context, DateTime, Duration, Effect, Layer, Option, Schema } from "effect"
import type { Crypto } from "effect"
import { ActorResolver } from "../../framework/Authentication.ts"
import { defineTopic } from "../../framework/Outbox.ts"
import { dayOf } from "../../kernel/Day.ts"
import type { Day, DayClock } from "../../kernel/Day.ts"
import { ApiTokenId, SessionId, UserId } from "../../kernel/Ids.ts"
import { newId } from "../../kernel/NewId.ts"
import { IdentityRepo } from "./IdentityRepo.ts"
import { BadCredentials, UsernameTaken, passwordSubject } from "./Account.ts"
import { ApiTokenNotFound } from "./ApiToken.ts"
import { applyPatch, defaultPreferences } from "./Preferences.ts"
import type { DisplayName, Password, Profile, Subject, Username } from "./Account.ts"
import type { ApiTokenName, ApiTokenSummary, Secret } from "./ApiToken.ts"
import type { Preferences, PreferencesPatch } from "./Preferences.ts"
import { Passwords } from "./Passwords.ts"
import type { Schedule } from "./ReminderTimes.ts"
import * as Secrets from "./Secrets.ts"

const sessionLifetime = Duration.days(30)

export type SignUp = {
  readonly username: Username
  readonly password: Password
  readonly displayName: DisplayName
}

export type LogIn = { readonly username: Username; readonly password: Password }

export class Identity extends Context.Service<
  Identity,
  {
    provisionUser(claims: { readonly subject: Subject; readonly displayName: DisplayName }): Effect.Effect<UserId>
    signUp(input: SignUp): Effect.Effect<UserId, UsernameTaken>
    logIn(input: LogIn): Effect.Effect<UserId, BadCredentials>
    issueSession(userId: UserId): Effect.Effect<Secret>
    endSession(token: string): Effect.Effect<void>
    profile(userId: UserId): Effect.Effect<Profile>
    updatePreferences(userId: UserId, patch: PreferencesPatch): Effect.Effect<Preferences>
    dayClock(userId: UserId): Effect.Effect<DayClock>
    today(userId: UserId): Effect.Effect<Day>
    readonly schedules: Effect.Effect<ReadonlyArray<{ readonly userId: UserId; readonly schedule: Schedule }>>
    issueApiToken(
      userId: UserId,
      name: ApiTokenName
    ): Effect.Effect<{ readonly secret: Secret; readonly token: ApiTokenSummary }>
    listApiTokens(userId: UserId): Effect.Effect<ReadonlyArray<ApiTokenSummary>>
    revokeApiToken(userId: UserId, tokenId: ApiTokenId): Effect.Effect<void, ApiTokenNotFound>
  }
>()("habits/domains/identity/Identity") {
  static readonly remindersChanged = defineTopic("identity.reminders-changed", Schema.Struct({ userId: UserId }))

  static readonly layerNoDeps: Layer.Layer<Identity, never, IdentityRepo | Passwords | Crypto.Crypto> = Layer.effect(
    Identity,
    Effect.gen(function* () {
      const repo = yield* IdentityRepo
      const passwords = yield* Passwords
      const context = yield* Effect.context<Crypto.Crypto>()

      const requireUser = Effect.fnUntraced(function* (userId: UserId) {
        const user = yield* repo.findUser(userId).pipe(Effect.orDie)
        if (Option.isNone(user)) return yield* Effect.die(`actor ${userId} has no user row`)

        return user.value
      })

      const provisionUser = Effect.fn("Identity.provisionUser")(
        function* (claims: { readonly subject: Subject; readonly displayName: DisplayName }) {
          const existing = yield* repo.findUserBySubject(claims.subject)
          if (Option.isSome(existing)) return existing.value.id

          const id = yield* newId(UserId)
          const now = yield* DateTime.now

          yield* repo.insertUser(
            { id, subject: claims.subject, displayName: claims.displayName, preferences: defaultPreferences },
            now
          )

          return id
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const signUp = Effect.fn("Identity.signUp")(function* (input: SignUp) {
        yield* Effect.annotateCurrentSpan({ "habits.username": input.username })
        const taken = yield* repo.findPassword(input.username).pipe(Effect.orDie)
        if (Option.isSome(taken)) return yield* new UsernameTaken({ username: input.username })

        const userId = yield* provisionUser({
          subject: passwordSubject(input.username),
          displayName: input.displayName
        })
        const hash = yield* passwords.hash(input.password)
        const now = yield* DateTime.now

        yield* repo.insertPassword({ userId, username: input.username, hash, now }).pipe(Effect.orDie)

        return userId
      })

      const logIn = Effect.fn("Identity.logIn")(function* (input: LogIn) {
        yield* Effect.annotateCurrentSpan({ "habits.username": input.username })
        const stored = yield* repo.findPassword(input.username).pipe(Effect.orDie)
        if (Option.isNone(stored)) return yield* new BadCredentials()

        const matches = yield* passwords.verify(input.password, stored.value.hash)
        if (!matches) return yield* new BadCredentials()

        return stored.value.userId
      })

      const issueSession = Effect.fn("Identity.issueSession")(
        function* (userId: UserId) {
          const secret = yield* Secrets.generate
          const tokenHash = yield* Secrets.hash(secret)
          const id = yield* newId(SessionId)
          const now = yield* DateTime.now

          yield* repo.insertSession({
            id,
            userId,
            tokenHash,
            now,
            expiresAt: DateTime.addDuration(now, sessionLifetime)
          })

          return secret
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const endSession = Effect.fn("Identity.endSession")(
        function* (token: string) {
          const now = yield* DateTime.now

          yield* repo.endSession(yield* Secrets.hash(token), now)
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const profile = Effect.fn("Identity.profile")(function* (userId: UserId) {
        const user = yield* requireUser(userId)
        const username = yield* repo.findUsername(userId).pipe(Effect.orDie)

        return {
          userId,
          displayName: user.displayName,
          username: Option.getOrNull(username),
          preferences: user.preferences
        }
      })

      const updatePreferences = Effect.fn("Identity.updatePreferences")(function* (
        userId: UserId,
        patch: PreferencesPatch
      ) {
        const user = yield* requireUser(userId)
        const preferences = applyPatch(user.preferences, patch)

        yield* repo.savePreferences(userId, preferences).pipe(Effect.orDie)

        return preferences
      })

      const dayClock = Effect.fn("Identity.dayClock")(function* (userId: UserId) {
        const user = yield* requireUser(userId)
        const timeZone = yield* DateTime.zoneMakeNamedEffect(user.preferences.timeZone).pipe(Effect.orDie)

        return { timeZone, cutoffHour: user.preferences.dayCutoffHour }
      })

      const today = Effect.fn("Identity.today")(function* (userId: UserId) {
        const clock = yield* dayClock(userId)
        const now = yield* DateTime.now

        return dayOf(now, clock)
      })

      const schedules = Effect.gen(function* () {
        const users = yield* repo.listUsers.pipe(Effect.orDie)

        return yield* Effect.forEach(users, (user) =>
          DateTime.zoneMakeNamedEffect(user.preferences.timeZone).pipe(
            Effect.orDie,
            Effect.map((timeZone) => ({
              userId: user.id,
              schedule: {
                clock: { timeZone, cutoffHour: user.preferences.dayCutoffHour },
                reminders: user.preferences.reminders
              }
            }))
          )
        )
      }).pipe(Effect.withSpan("Identity.schedules"))

      const issueApiToken = Effect.fn("Identity.issueApiToken")(
        function* (userId: UserId, name: ApiTokenName) {
          const secret = yield* Secrets.generate
          const tokenHash = yield* Secrets.hash(secret)
          const id = yield* newId(ApiTokenId)
          const now = yield* DateTime.now

          yield* repo.insertApiToken({ id, userId, name, tokenHash, now })

          return { secret, token: { id, name, createdAt: now } }
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const listApiTokens = Effect.fn("Identity.listApiTokens")(function* (userId: UserId) {
        return yield* repo.listApiTokens(userId)
      }, Effect.orDie)

      const revokeApiToken = Effect.fn("Identity.revokeApiToken")(function* (userId: UserId, tokenId: ApiTokenId) {
        const now = yield* DateTime.now
        const revoked = yield* repo.revokeApiToken(userId, tokenId, now).pipe(Effect.orDie)
        if (!revoked) return yield* new ApiTokenNotFound({ tokenId })
      })

      return Identity.of({
        provisionUser,
        signUp,
        logIn,
        issueSession,
        endSession,
        profile,
        updatePreferences,
        dayClock,
        today,
        schedules,
        issueApiToken,
        listApiTokens,
        revokeApiToken
      })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide([IdentityRepo.layer, Passwords.bun]))

  static readonly today: Layer.Layer<Today, never, Identity> = Layer.effect(
    Today,
    Effect.map(Identity, (identity) => Today.of({ of: identity.today }))
  )

  static readonly actorResolverNoDeps: Layer.Layer<ActorResolver, never, IdentityRepo | Crypto.Crypto> = Layer.effect(
    ActorResolver,
    Effect.gen(function* () {
      const repo = yield* IdentityRepo
      const context = yield* Effect.context<Crypto.Crypto>()

      const fromApiToken = Effect.fn("ActorResolver.fromApiToken")(
        function* (token: string) {
          return yield* repo.findUserIdByApiToken(yield* Secrets.hash(token))
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      const fromSession = Effect.fn("ActorResolver.fromSession")(
        function* (token: string) {
          const now = yield* DateTime.now

          return yield* repo.findUserIdBySession(yield* Secrets.hash(token), now)
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      return ActorResolver.of({ fromApiToken, fromSession })
    })
  )

  static readonly actorResolver = this.actorResolverNoDeps.pipe(Layer.provide(IdentityRepo.layer))
}
