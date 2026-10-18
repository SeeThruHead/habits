import { Crypto, Effect, Schema } from "effect";

export const newId = Effect.fnUntraced(function* <A>(schema: Schema.Codec<A, string>) {
  const crypto = yield* Crypto.Crypto;
  const value = yield* crypto.randomUUIDv7().pipe(Effect.orDie);

  return yield* Schema.decodeEffect(schema)(value).pipe(Effect.orDie);
});
