import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { ApiTokenName } from "../../domains/identity/ApiToken.ts"
import { Percent } from "../../domains/identity/Preferences.ts"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "./handlers.ts"

describe("account handlers", () => {
  it.effect("return the profile with today, and tokens only when asked", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      yield* createApiToken.run({ name: ApiTokenName.make("Claude Code") }).pipe(run)

      const plain = yield* getProfile.run({}).pipe(run)
      const withTokens = yield* getProfile.run({ withTokens: true }).pipe(run)

      assert.strictEqual(plain.today, "2026-10-18")
      assert.strictEqual(plain.profile.displayName, "Shane")
      assert.lengthOf(plain.tokens, 0)
      assert.deepStrictEqual(
        withTokens.tokens.map((token) => token.name),
        ["Claude Code"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("update preferences and revoke tokens", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const created = yield* createApiToken.run({ name: ApiTokenName.make("Codex") }).pipe(run)

      const preferences = yield* updatePreferences.run({ away: true, awayShare: Percent.make(40) }).pipe(run)
      yield* revokeApiToken.run({ tokenId: created.token.id }).pipe(run)
      const again = yield* revokeApiToken.run({ tokenId: created.token.id }).pipe(run, Effect.flip)

      assert.isTrue(preferences.away)
      assert.strictEqual(preferences.awayShare, 40)
      assert.strictEqual(again._tag, "ApiTokenNotFound")
    }).pipe(Effect.provide(TestServices))
  )
})
