import { Context, DateTime, Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlError, SqlSchema } from "effect/sql";
import { ApiTokenId, SessionId, UserId } from "../../kernel/Ids.ts";
import { ApiTokenName, SecretHash, Subject, User } from "./model.ts";

export class IdentityRepoError extends Schema.TaggedError<
  IdentityRepoError,
  { readonly brand: unique symbol }
>()("IdentityRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError) => new IdentityRepoError({ cause }),
);

const UserRow = Schema.Struct({
  id: Schema.String,
  subject: Schema.String,
  display_name: Schema.String,
  time_zone: Schema.String,
  day_cutoff_hour: Schema.Int,
});

const toUser = (row: typeof UserRow.Type) =>
  Schema.decodeEffect(User)({
    id: row.id,
    subject: row.subject,
    displayName: row.display_name,
    timeZone: row.time_zone,
    dayCutoffHour: row.day_cutoff_hour,
  });

const UserIdRow = Schema.Struct({ user_id: UserId });

export class IdentityRepo extends Context.Service<
  IdentityRepo,
  {
    insertUser(user: User, now: DateTime.Utc): Effect.Effect<void, IdentityRepoError>;
    findUserBySubject(subject: Subject): Effect.Effect<Option.Option<User>, IdentityRepoError>;
    findUser(id: UserId): Effect.Effect<Option.Option<User>, IdentityRepoError>;
    insertApiToken(token: {
      readonly id: ApiTokenId;
      readonly userId: UserId;
      readonly name: ApiTokenName;
      readonly tokenHash: SecretHash;
      readonly now: DateTime.Utc;
    }): Effect.Effect<void, IdentityRepoError>;
    findUserIdByApiToken(
      tokenHash: SecretHash,
    ): Effect.Effect<Option.Option<UserId>, IdentityRepoError>;
    insertSession(session: {
      readonly id: SessionId;
      readonly userId: UserId;
      readonly tokenHash: SecretHash;
      readonly now: DateTime.Utc;
      readonly expiresAt: DateTime.Utc;
    }): Effect.Effect<void, IdentityRepoError>;
    findUserIdBySession(
      tokenHash: SecretHash,
      now: DateTime.Utc,
    ): Effect.Effect<Option.Option<UserId>, IdentityRepoError>;
  }
>()("habits/domains/identity/IdentityRepo") {
  static readonly layer: Layer.Layer<IdentityRepo, never, SqlClient.SqlClient> = Layer.effect(
    IdentityRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      const userBySubject = SqlSchema.findOneOption({
        Request: Subject,
        Result: UserRow,
        execute: (subject) => sql`SELECT * FROM identity_users WHERE subject = ${subject}`,
      });

      const userById = SqlSchema.findOneOption({
        Request: UserId,
        Result: UserRow,
        execute: (id) => sql`SELECT * FROM identity_users WHERE id = ${id}`,
      });

      const userIdByApiToken = SqlSchema.findOneOption({
        Request: SecretHash,
        Result: UserIdRow,
        execute: (hash) =>
          sql`SELECT user_id FROM identity_api_tokens WHERE token_hash = ${hash} AND revoked_at IS NULL`,
      });

      const userIdBySession = SqlSchema.findOneOption({
        Request: Schema.Struct({ hash: SecretHash, now: Schema.String }),
        Result: UserIdRow,
        execute: ({ hash, now }) =>
          sql`SELECT user_id FROM identity_sessions WHERE token_hash = ${hash} AND expires_at > ${now}`,
      });

      const decodeUser = Effect.fnUntraced(function* (row: Option.Option<typeof UserRow.Type>) {
        if (Option.isNone(row)) return Option.none<User>();

        return Option.some(yield* toUser(row.value));
      });

      const insertUser = Effect.fn("IdentityRepo.insertUser")(function* (
        user: User,
        now: DateTime.Utc,
      ) {
        yield* sql`
          INSERT INTO identity_users (id, subject, display_name, time_zone, day_cutoff_hour, created_at)
          VALUES (${user.id}, ${user.subject}, ${user.displayName}, ${user.timeZone}, ${user.dayCutoffHour}, ${DateTime.formatIso(now)})
        `;
      }, repoError);

      const findUserBySubject = Effect.fn("IdentityRepo.findUserBySubject")(function* (
        subject: Subject,
      ) {
        return yield* decodeUser(yield* userBySubject(subject));
      }, repoError);

      const findUser = Effect.fn("IdentityRepo.findUser")(function* (id: UserId) {
        return yield* decodeUser(yield* userById(id));
      }, repoError);

      const insertApiToken = Effect.fn("IdentityRepo.insertApiToken")(function* (token: {
        readonly id: ApiTokenId;
        readonly userId: UserId;
        readonly name: ApiTokenName;
        readonly tokenHash: SecretHash;
        readonly now: DateTime.Utc;
      }) {
        yield* sql`
          INSERT INTO identity_api_tokens (id, user_id, name, token_hash, created_at)
          VALUES (${token.id}, ${token.userId}, ${token.name}, ${token.tokenHash}, ${DateTime.formatIso(token.now)})
        `;
      }, repoError);

      const findUserIdByApiToken = Effect.fn("IdentityRepo.findUserIdByApiToken")(function* (
        tokenHash: SecretHash,
      ) {
        const row = yield* userIdByApiToken(tokenHash);

        return Option.map(row, (r) => r.user_id);
      }, repoError);

      const insertSession = Effect.fn("IdentityRepo.insertSession")(function* (session: {
        readonly id: SessionId;
        readonly userId: UserId;
        readonly tokenHash: SecretHash;
        readonly now: DateTime.Utc;
        readonly expiresAt: DateTime.Utc;
      }) {
        yield* sql`
          INSERT INTO identity_sessions (id, user_id, token_hash, created_at, expires_at)
          VALUES (${session.id}, ${session.userId}, ${session.tokenHash}, ${DateTime.formatIso(session.now)}, ${DateTime.formatIso(session.expiresAt)})
        `;
      }, repoError);

      const findUserIdBySession = Effect.fn("IdentityRepo.findUserIdBySession")(function* (
        tokenHash: SecretHash,
        now: DateTime.Utc,
      ) {
        const row = yield* userIdBySession({ hash: tokenHash, now: DateTime.formatIso(now) });

        return Option.map(row, (r) => r.user_id);
      }, repoError);

      return IdentityRepo.of({
        insertUser,
        findUserBySubject,
        findUser,
        insertApiToken,
        findUserIdByApiToken,
        insertSession,
        findUserIdBySession,
      });
    }),
  );
}
