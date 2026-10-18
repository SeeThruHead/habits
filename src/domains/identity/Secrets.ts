import { Crypto, Effect, Schema } from "effect";
import { Base64Url, Hex } from "effect/encoding";
import { Secret, SecretHash } from "./model.ts";

export const generate = Effect.gen(function* () {
  const crypto = yield* Crypto.Crypto;
  const bytes = yield* crypto.randomBytes(32).pipe(Effect.orDie);

  return yield* Schema.decodeEffect(Secret)(Base64Url.encode(bytes)).pipe(Effect.orDie);
});

export const hash = Effect.fnUntraced(function* (secret: string) {
  const crypto = yield* Crypto.Crypto;
  const digest = yield* crypto
    .digest("SHA-256", new TextEncoder().encode(secret))
    .pipe(Effect.orDie);

  return yield* Schema.decodeEffect(SecretHash)(Hex.encode(digest)).pipe(Effect.orDie);
});
