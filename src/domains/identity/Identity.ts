import { Context, DateTime, Duration, Effect, Layer, Option } from "effect";
import type { Crypto } from "effect";
import { ActorResolver } from "../../framework/Authentication.ts";
import type { DayClock } from "../../kernel/Day.ts";
import { ApiTokenId, SessionId, UserId } from "../../kernel/Ids.ts";
import { newId } from "../../kernel/NewId.ts";
import { IdentityRepo } from "./IdentityRepo.ts";
import { defaultPreferences } from "./model.ts";
import type { ApiTokenName, DisplayName, Secret, Subject } from "./model.ts";
import * as Secrets from "./Secrets.ts";

const sessionLifetime = Duration.days(30);

export class Identity extends Context.Service<
  Identity,
  {
    provisionUser(claims: {
      readonly subject: Subject;
      readonly displayName: DisplayName;
    }): Effect.Effect<UserId>;
    issueApiToken(userId: UserId, name: ApiTokenName): Effect.Effect<Secret>;
    issueSession(userId: UserId): Effect.Effect<Secret>;
    dayClock(userId: UserId): Effect.Effect<DayClock>;
  }
>()("habits/domains/identity/Identity") {
  static readonly layerNoDeps: Layer.Layer<Identity, never, IdentityRepo | Crypto.Crypto> =
    Layer.effect(
      Identity,
      Effect.gen(function* () {
        const repo = yield* IdentityRepo;
        const context = yield* Effect.context<Crypto.Crypto>();

        const provisionUser = Effect.fn("Identity.provisionUser")(
          function* (claims: { readonly subject: Subject; readonly displayName: DisplayName }) {
            const existing = yield* repo.findUserBySubject(claims.subject);
            if (Option.isSome(existing)) return existing.value.id;

            const id = yield* newId(UserId);
            const now = yield* DateTime.now;

            yield* repo.insertUser(
              {
                id,
                subject: claims.subject,
                displayName: claims.displayName,
                ...defaultPreferences,
              },
              now,
            );

            return id;
          },
          Effect.orDie,
          Effect.provideContext(context),
        );

        const issueApiToken = Effect.fn("Identity.issueApiToken")(
          function* (userId: UserId, name: ApiTokenName) {
            const secret = yield* Secrets.generate;
            const tokenHash = yield* Secrets.hash(secret);
            const id = yield* newId(ApiTokenId);
            const now = yield* DateTime.now;

            yield* repo.insertApiToken({ id, userId, name, tokenHash, now });

            return secret;
          },
          Effect.orDie,
          Effect.provideContext(context),
        );

        const issueSession = Effect.fn("Identity.issueSession")(
          function* (userId: UserId) {
            const secret = yield* Secrets.generate;
            const tokenHash = yield* Secrets.hash(secret);
            const id = yield* newId(SessionId);
            const now = yield* DateTime.now;

            yield* repo.insertSession({
              id,
              userId,
              tokenHash,
              now,
              expiresAt: DateTime.addDuration(now, sessionLifetime),
            });

            return secret;
          },
          Effect.orDie,
          Effect.provideContext(context),
        );

        const dayClock = Effect.fn("Identity.dayClock")(function* (userId: UserId) {
          const user = yield* repo.findUser(userId);
          if (Option.isNone(user)) return yield* Effect.die(`actor ${userId} has no user row`);

          const timeZone = yield* DateTime.zoneMakeNamedEffect(user.value.timeZone);

          return { timeZone, cutoffHour: user.value.dayCutoffHour };
        }, Effect.orDie);

        return Identity.of({ provisionUser, issueApiToken, issueSession, dayClock });
      }),
    );

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(IdentityRepo.layer));

  static readonly actorResolverNoDeps: Layer.Layer<
    ActorResolver,
    never,
    IdentityRepo | Crypto.Crypto
  > = Layer.effect(
    ActorResolver,
    Effect.gen(function* () {
      const repo = yield* IdentityRepo;
      const context = yield* Effect.context<Crypto.Crypto>();

      const fromApiToken = Effect.fn("ActorResolver.fromApiToken")(
        function* (token: string) {
          return yield* repo.findUserIdByApiToken(yield* Secrets.hash(token));
        },
        Effect.orDie,
        Effect.provideContext(context),
      );

      const fromSession = Effect.fn("ActorResolver.fromSession")(
        function* (token: string) {
          const now = yield* DateTime.now;

          return yield* repo.findUserIdBySession(yield* Secrets.hash(token), now);
        },
        Effect.orDie,
        Effect.provideContext(context),
      );

      return ActorResolver.of({ fromApiToken, fromSession });
    }),
  );

  static readonly actorResolver = this.actorResolverNoDeps.pipe(Layer.provide(IdentityRepo.layer));
}
