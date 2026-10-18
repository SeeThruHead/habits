import { BunCrypto } from "@effect/platform-bun";
import { DateTime, Effect, Layer } from "effect";
import { TestClock, TestCrypto } from "effect/testing";
import { migrations } from "../src/app/migrations.ts";
import { Services } from "../src/app/Routes.ts";
import { Identity } from "../src/domains/identity/Identity.ts";
import { DisplayName, Subject } from "../src/domains/identity/model.ts";
import * as Database from "../src/framework/Database.ts";
import { Actor } from "../src/kernel/Actor.ts";

export const Crypto = TestCrypto.layer("habits").pipe(Layer.provide(BunCrypto.layer));

export const Infrastructure = Layer.mergeAll(
  Database.layer({ filename: ":memory:", migrations }),
  Crypto,
);

export const TestServices = Services.pipe(Layer.provideMerge(Infrastructure));

export const now = DateTime.makeUnsafe("2026-10-18T16:00:00Z");

export const atNow = TestClock.setTime(DateTime.toEpochMillis(now));

export const signedIn = Effect.gen(function* () {
  const identity = yield* Identity;
  const userId = yield* identity.provisionUser({
    subject: Subject.make("pocket-id|shane"),
    displayName: DisplayName.make("Shane"),
  });

  return Actor.of({ userId });
});

export const asActor =
  (actor: Actor["Service"]) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, Exclude<R, Actor>> =>
    Effect.provideService(effect, Actor, actor);
