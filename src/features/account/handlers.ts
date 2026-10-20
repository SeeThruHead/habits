import { Effect } from "effect"
import { Identity } from "../../domains/identity/Identity.ts"
import { changesReminders } from "../../domains/identity/Preferences.ts"
import { Outbox } from "../../framework/Outbox.ts"
import * as Handler from "../../framework/Handler.ts"
import { Actor } from "../../kernel/Actor.ts"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "./contract.ts"

export const getProfile = Handler.make(
  GetProfile,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity

    const profile = yield* identity.profile(actor.userId)
    const today = yield* identity.today(actor.userId)
    const tokens = input.withTokens === true ? yield* identity.listApiTokens(actor.userId) : []

    return { profile, today, tokens }
  })
)

export const updatePreferences = Handler.make(
  UpdatePreferences,
  Effect.fnUntraced(function* (patch) {
    const actor = yield* Actor
    const identity = yield* Identity
    const outbox = yield* Outbox

    const preferences = yield* identity.updatePreferences(actor.userId, patch)
    if (changesReminders(patch)) yield* outbox.enqueue(Identity.remindersChanged, { userId: actor.userId })

    return preferences
  })
)

export const createApiToken = Handler.make(
  CreateApiToken,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity

    return yield* identity.issueApiToken(actor.userId, input.name)
  })
)

export const revokeApiToken = Handler.make(
  RevokeApiToken,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity

    yield* identity.revokeApiToken(actor.userId, input.tokenId)
  })
)
