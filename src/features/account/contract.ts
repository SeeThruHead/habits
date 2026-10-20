import { Schema } from "effect"
import { Profile } from "../../domains/identity/Account.ts"
import { ApiTokenName, ApiTokenNotFound, ApiTokenSummary, Secret } from "../../domains/identity/ApiToken.ts"
import { Preferences, PreferencesPatch } from "../../domains/identity/Preferences.ts"
import { VapidPublicKey } from "../../domains/notifications/Push.ts"
import * as Action from "../../framework/Action.ts"
import { Day } from "../../kernel/Day.ts"
import { ApiTokenId } from "../../kernel/Ids.ts"

export const ProfileView = Schema.Struct({
  profile: Profile,
  today: Day,
  tokens: Schema.Array(ApiTokenSummary),
  pushKey: VapidPublicKey
})
export type ProfileView = typeof ProfileView.Type

export const GetProfile = Action.query("GetProfile", {
  description:
    "Who is signed in, their preferences, today's date in their time zone, the key browsers subscribe to notifications with, and optionally their agent tokens.",
  input: { withTokens: Schema.optionalKey(Schema.Boolean) },
  success: ProfileView,
  error: Schema.Never
})

export const UpdatePreferences = Action.command("UpdatePreferences", {
  description:
    "Change preferences. Only the fields given change: appearance, time zone, the hour a day ends (0 to 6), away mode, the share of targets while away, reminders.",
  input: PreferencesPatch.fields,
  success: Preferences,
  error: Schema.Never
})

export const CreateApiToken = Action.command("CreateApiToken", {
  description:
    "Create a token an agent (Claude Code, Codex, Claude Desktop) uses to call the MCP endpoint. The secret is shown once.",
  input: { name: ApiTokenName },
  success: Schema.Struct({ secret: Secret, token: ApiTokenSummary }),
  error: Schema.Never
})

export const RevokeApiToken = Action.command("RevokeApiToken", {
  description: "Revoke an agent token so it stops working.",
  input: { tokenId: ApiTokenId },
  success: Schema.Void,
  error: ApiTokenNotFound
})
