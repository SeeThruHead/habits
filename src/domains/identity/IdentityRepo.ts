import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { DayCutoffHour, TimeZoneName } from "../../kernel/Day.ts"
import { ApiTokenId, SessionId, UserId } from "../../kernel/Ids.ts"
import { DisplayName, PasswordHash, Subject, User, Username } from "./Account.ts"
import { ApiTokenName, ApiTokenSummary, SecretHash } from "./ApiToken.ts"
import { StoredSettings } from "./Preferences.ts"
import type { Preferences, Settings } from "./Preferences.ts"

export class IdentityRepoError extends Schema.TaggedError<IdentityRepoError, { readonly brand: unique symbol }>()(
  "IdentityRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new IdentityRepoError({ cause }))

const SettingsJson = Schema.fromJsonString(StoredSettings)

const UserRow = Schema.Struct({
  id: UserId,
  subject: Subject,
  display_name: DisplayName,
  time_zone: TimeZoneName,
  day_cutoff_hour: DayCutoffHour,
  settings: SettingsJson
})

const toUser = (row: typeof UserRow.Type): User => ({
  id: row.id,
  subject: row.subject,
  displayName: row.display_name,
  preferences: { timeZone: row.time_zone, dayCutoffHour: row.day_cutoff_hour, ...row.settings }
})

const UserIdRow = Schema.Struct({ user_id: UserId })

const PasswordRow = Schema.Struct({ user_id: UserId, password_hash: PasswordHash })

const UsernameRow = Schema.Struct({ username: Username })

const TokenRow = Schema.Struct({ id: ApiTokenId, name: ApiTokenName, created_at: Schema.String })

const IdRow = Schema.Struct({ id: Schema.String })

const settingsOf = (preferences: Preferences): Settings => ({
  appearance: preferences.appearance,
  away: preferences.away,
  awayShare: preferences.awayShare,
  reminders: preferences.reminders
})

export class IdentityRepo extends Context.Service<
  IdentityRepo,
  {
    insertUser(user: User, now: DateTime.Utc): Effect.Effect<void, IdentityRepoError>
    findUserBySubject(subject: Subject): Effect.Effect<Option.Option<User>, IdentityRepoError>
    findUser(id: UserId): Effect.Effect<Option.Option<User>, IdentityRepoError>
    readonly listUsers: Effect.Effect<ReadonlyArray<User>, IdentityRepoError>
    savePreferences(id: UserId, preferences: Preferences): Effect.Effect<void, IdentityRepoError>
    insertPassword(entry: {
      readonly userId: UserId
      readonly username: Username
      readonly hash: PasswordHash
      readonly now: DateTime.Utc
    }): Effect.Effect<void, IdentityRepoError>
    findPassword(
      username: Username
    ): Effect.Effect<Option.Option<{ readonly userId: UserId; readonly hash: PasswordHash }>, IdentityRepoError>
    findUsername(userId: UserId): Effect.Effect<Option.Option<Username>, IdentityRepoError>
    insertApiToken(token: {
      readonly id: ApiTokenId
      readonly userId: UserId
      readonly name: ApiTokenName
      readonly tokenHash: SecretHash
      readonly now: DateTime.Utc
    }): Effect.Effect<void, IdentityRepoError>
    findUserIdByApiToken(tokenHash: SecretHash): Effect.Effect<Option.Option<UserId>, IdentityRepoError>
    listApiTokens(userId: UserId): Effect.Effect<ReadonlyArray<ApiTokenSummary>, IdentityRepoError>
    revokeApiToken(userId: UserId, id: ApiTokenId, now: DateTime.Utc): Effect.Effect<boolean, IdentityRepoError>
    insertSession(session: {
      readonly id: SessionId
      readonly userId: UserId
      readonly tokenHash: SecretHash
      readonly now: DateTime.Utc
      readonly expiresAt: DateTime.Utc
    }): Effect.Effect<void, IdentityRepoError>
    findUserIdBySession(
      tokenHash: SecretHash,
      now: DateTime.Utc
    ): Effect.Effect<Option.Option<UserId>, IdentityRepoError>
    endSession(tokenHash: SecretHash, now: DateTime.Utc): Effect.Effect<void, IdentityRepoError>
  }
>()("habits/domains/identity/IdentityRepo") {
  static readonly layer: Layer.Layer<IdentityRepo, never, SqlClient.SqlClient> = Layer.effect(
    IdentityRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const userBySubject = SqlSchema.findOneOption({
        Request: Subject,
        Result: UserRow,
        execute: (subject) => sql`SELECT * FROM identity_users WHERE subject = ${subject}`
      })

      const userById = SqlSchema.findOneOption({
        Request: UserId,
        Result: UserRow,
        execute: (id) => sql`SELECT * FROM identity_users WHERE id = ${id}`
      })

      const allUsers = SqlSchema.findAll({
        Request: Schema.Void,
        Result: UserRow,
        execute: () => sql`SELECT * FROM identity_users ORDER BY created_at, id`
      })

      const passwordByUsername = SqlSchema.findOneOption({
        Request: Username,
        Result: PasswordRow,
        execute: (username) => sql`SELECT user_id, password_hash FROM identity_passwords WHERE username = ${username}`
      })

      const usernameByUser = SqlSchema.findOneOption({
        Request: UserId,
        Result: UsernameRow,
        execute: (userId) => sql`SELECT username FROM identity_passwords WHERE user_id = ${userId}`
      })

      const userIdByApiToken = SqlSchema.findOneOption({
        Request: SecretHash,
        Result: UserIdRow,
        execute: (hash) =>
          sql`SELECT user_id FROM identity_api_tokens WHERE token_hash = ${hash} AND revoked_at IS NULL`
      })

      const tokensOf = SqlSchema.findAll({
        Request: UserId,
        Result: TokenRow,
        execute: (userId) =>
          sql`SELECT id, name, created_at FROM identity_api_tokens WHERE user_id = ${userId} AND revoked_at IS NULL ORDER BY created_at, rowid`
      })

      const revokeToken = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, id: ApiTokenId, now: Schema.String }),
        Result: IdRow,
        execute: ({ userId, id, now }) =>
          sql`UPDATE identity_api_tokens SET revoked_at = ${now} WHERE user_id = ${userId} AND id = ${id} AND revoked_at IS NULL RETURNING id`
      })

      const userIdBySession = SqlSchema.findOneOption({
        Request: Schema.Struct({ hash: SecretHash, now: Schema.String }),
        Result: UserIdRow,
        execute: ({ hash, now }) =>
          sql`SELECT user_id FROM identity_sessions WHERE token_hash = ${hash} AND expires_at > ${now} AND ended_at IS NULL`
      })

      const encodeSettings = Schema.encodeEffect(SettingsJson)

      const insertUser = Effect.fn("IdentityRepo.insertUser")(function* (user: User, now: DateTime.Utc) {
        const settings = yield* encodeSettings(settingsOf(user.preferences))

        yield* sql`
          INSERT INTO identity_users (id, subject, display_name, time_zone, day_cutoff_hour, settings, created_at)
          VALUES (${user.id}, ${user.subject}, ${user.displayName}, ${user.preferences.timeZone},
                  ${user.preferences.dayCutoffHour}, ${settings}, ${DateTime.formatIso(now)})
        `
      }, repoError)

      const findUserBySubject = Effect.fn("IdentityRepo.findUserBySubject")(function* (subject: Subject) {
        return Option.map(yield* userBySubject(subject), toUser)
      }, repoError)

      const findUser = Effect.fn("IdentityRepo.findUser")(function* (id: UserId) {
        return Option.map(yield* userById(id), toUser)
      }, repoError)

      const listUsers = allUsers(undefined).pipe(
        Effect.map((rows) => rows.map(toUser)),
        repoError,
        Effect.withSpan("IdentityRepo.listUsers")
      )

      const savePreferences = Effect.fn("IdentityRepo.savePreferences")(function* (
        id: UserId,
        preferences: Preferences
      ) {
        const settings = yield* encodeSettings(settingsOf(preferences))

        yield* sql`
          UPDATE identity_users
          SET time_zone = ${preferences.timeZone}, day_cutoff_hour = ${preferences.dayCutoffHour}, settings = ${settings}
          WHERE id = ${id}
        `
      }, repoError)

      const insertPassword = Effect.fn("IdentityRepo.insertPassword")(function* (entry: {
        readonly userId: UserId
        readonly username: Username
        readonly hash: PasswordHash
        readonly now: DateTime.Utc
      }) {
        yield* sql`
          INSERT INTO identity_passwords (user_id, username, password_hash, created_at)
          VALUES (${entry.userId}, ${entry.username}, ${entry.hash}, ${DateTime.formatIso(entry.now)})
        `
      }, repoError)

      const findPassword = Effect.fn("IdentityRepo.findPassword")(function* (username: Username) {
        return Option.map(yield* passwordByUsername(username), (row) => ({
          userId: row.user_id,
          hash: row.password_hash
        }))
      }, repoError)

      const findUsername = Effect.fn("IdentityRepo.findUsername")(function* (userId: UserId) {
        return Option.map(yield* usernameByUser(userId), (row) => row.username)
      }, repoError)

      const insertApiToken = Effect.fn("IdentityRepo.insertApiToken")(function* (token: {
        readonly id: ApiTokenId
        readonly userId: UserId
        readonly name: ApiTokenName
        readonly tokenHash: SecretHash
        readonly now: DateTime.Utc
      }) {
        yield* sql`
          INSERT INTO identity_api_tokens (id, user_id, name, token_hash, created_at)
          VALUES (${token.id}, ${token.userId}, ${token.name}, ${token.tokenHash}, ${DateTime.formatIso(token.now)})
        `
      }, repoError)

      const findUserIdByApiToken = Effect.fn("IdentityRepo.findUserIdByApiToken")(function* (tokenHash: SecretHash) {
        return Option.map(yield* userIdByApiToken(tokenHash), (row) => row.user_id)
      }, repoError)

      const listApiTokens = Effect.fn("IdentityRepo.listApiTokens")(function* (userId: UserId) {
        const rows = yield* tokensOf(userId)

        return yield* Schema.decodeEffect(Schema.Array(ApiTokenSummary))(
          rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }))
        )
      }, repoError)

      const revokeApiToken = Effect.fn("IdentityRepo.revokeApiToken")(function* (
        userId: UserId,
        id: ApiTokenId,
        now: DateTime.Utc
      ) {
        const rows = yield* revokeToken({ userId, id, now: DateTime.formatIso(now) })

        return rows.length > 0
      }, repoError)

      const insertSession = Effect.fn("IdentityRepo.insertSession")(function* (session: {
        readonly id: SessionId
        readonly userId: UserId
        readonly tokenHash: SecretHash
        readonly now: DateTime.Utc
        readonly expiresAt: DateTime.Utc
      }) {
        yield* sql`
          INSERT INTO identity_sessions (id, user_id, token_hash, created_at, expires_at)
          VALUES (${session.id}, ${session.userId}, ${session.tokenHash}, ${DateTime.formatIso(session.now)}, ${DateTime.formatIso(session.expiresAt)})
        `
      }, repoError)

      const findUserIdBySession = Effect.fn("IdentityRepo.findUserIdBySession")(function* (
        tokenHash: SecretHash,
        now: DateTime.Utc
      ) {
        return Option.map(
          yield* userIdBySession({ hash: tokenHash, now: DateTime.formatIso(now) }),
          (row) => row.user_id
        )
      }, repoError)

      const endSession = Effect.fn("IdentityRepo.endSession")(function* (tokenHash: SecretHash, now: DateTime.Utc) {
        yield* sql`UPDATE identity_sessions SET ended_at = ${DateTime.formatIso(now)} WHERE token_hash = ${tokenHash} AND ended_at IS NULL`
      }, repoError)

      return IdentityRepo.of({
        insertUser,
        findUserBySubject,
        findUser,
        listUsers,
        savePreferences,
        insertPassword,
        findPassword,
        findUsername,
        insertApiToken,
        findUserIdByApiToken,
        listApiTokens,
        revokeApiToken,
        insertSession,
        findUserIdBySession,
        endSession
      })
    })
  )
}
