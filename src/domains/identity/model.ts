import { Effect, Schema } from "effect"
import { DayCutoffHour, TimeZoneName } from "../../kernel/Day.ts"
import { ApiTokenId, UserId } from "../../kernel/Ids.ts"

export const Subject = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("Subject"))
export type Subject = typeof Subject.Type

export const DisplayName = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(120)).pipe(
  Schema.brand("DisplayName")
)
export type DisplayName = typeof DisplayName.Type

export const Username = Schema.String.check(
  Schema.isPattern(/^[a-z0-9][a-z0-9._-]{2,31}$/, {
    message: "3 to 32 characters: lowercase letters, digits, dot, dash or underscore"
  })
).pipe(Schema.brand("Username"))
export type Username = typeof Username.Type

export const Password = Schema.String.check(
  Schema.isMinLength(8, { message: "at least 8 characters" }),
  Schema.isMaxLength(200)
).pipe(Schema.brand("Password"))
export type Password = typeof Password.Type

export const PasswordHash = Schema.String.check(Schema.isPattern(/^\$argon2id\$/)).pipe(Schema.brand("PasswordHash"))
export type PasswordHash = typeof PasswordHash.Type

export const ApiTokenName = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(80)).pipe(
  Schema.brand("ApiTokenName")
)
export type ApiTokenName = typeof ApiTokenName.Type

export const Secret = Schema.String.check(Schema.isMinLength(32)).pipe(Schema.brand("Secret"))
export type Secret = typeof Secret.Type

export const SecretHash = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)).pipe(Schema.brand("SecretHash"))
export type SecretHash = typeof SecretHash.Type

export const Look = Schema.Literals(["soft", "crisp", "calm"])
export type Look = typeof Look.Type

export const Palette = Schema.Literals(["linen", "ember", "tide", "moss", "dusk", "graphite", "bloom"])
export type Palette = typeof Palette.Type

export const Mode = Schema.Literals(["light", "dark"])
export type Mode = typeof Mode.Type

export const Appearance = Schema.Struct({ look: Look, palette: Palette, mode: Mode })
export type Appearance = typeof Appearance.Type

export const defaultAppearance: Appearance = { look: "soft", palette: "linen", mode: "light" }

export const ReminderSlot = Schema.Literals(["morning", "afternoon", "evening"])
export type ReminderSlot = typeof ReminderSlot.Type

export const MinuteOfDay = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 1439 })).pipe(
  Schema.brand("MinuteOfDay")
)
export type MinuteOfDay = typeof MinuteOfDay.Type

export const Percent = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 })).pipe(Schema.brand("Percent"))
export type Percent = typeof Percent.Type

export const Reminder = Schema.Struct({ slot: ReminderSlot, on: Schema.Boolean, minute: MinuteOfDay })
export type Reminder = typeof Reminder.Type

export const defaultReminders: ReadonlyArray<Reminder> = [
  { slot: "morning", on: true, minute: MinuteOfDay.make(480) },
  { slot: "afternoon", on: false, minute: MinuteOfDay.make(780) },
  { slot: "evening", on: true, minute: MinuteOfDay.make(1230) }
]

export const Settings = Schema.Struct({
  appearance: Appearance,
  away: Schema.Boolean,
  awayShare: Percent,
  reminders: Schema.Array(Reminder)
})
export type Settings = typeof Settings.Type

export const defaultSettings: Settings = {
  appearance: defaultAppearance,
  away: false,
  awayShare: Percent.make(20),
  reminders: defaultReminders
}

export const StoredSettings = Schema.Struct({
  appearance: Appearance.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.appearance))),
  away: Schema.Boolean.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.away))),
  awayShare: Percent.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.awayShare))),
  reminders: Schema.Array(Reminder).pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.reminders)))
})

export const Preferences = Schema.Struct({
  timeZone: TimeZoneName,
  dayCutoffHour: DayCutoffHour,
  ...Settings.fields
})
export type Preferences = typeof Preferences.Type

export const defaultPreferences: Preferences = {
  timeZone: TimeZoneName.make("America/Toronto"),
  dayCutoffHour: DayCutoffHour.make(2),
  ...defaultSettings
}

export const PreferencesPatch = Schema.Struct({
  timeZone: Schema.optionalKey(TimeZoneName),
  dayCutoffHour: Schema.optionalKey(DayCutoffHour),
  appearance: Schema.optionalKey(Appearance),
  away: Schema.optionalKey(Schema.Boolean),
  awayShare: Schema.optionalKey(Percent),
  reminders: Schema.optionalKey(Schema.Array(Reminder))
})
export type PreferencesPatch = typeof PreferencesPatch.Type

export const applyPatch = (preferences: Preferences, patch: PreferencesPatch): Preferences => ({
  ...preferences,
  ...patch
})

export const User = Schema.Struct({
  id: UserId,
  subject: Subject,
  displayName: DisplayName,
  preferences: Preferences
})
export type User = typeof User.Type

export const ApiTokenSummary = Schema.Struct({
  id: ApiTokenId,
  name: ApiTokenName,
  createdAt: Schema.DateTimeUtcFromString
})
export type ApiTokenSummary = typeof ApiTokenSummary.Type

export const Profile = Schema.Struct({
  userId: UserId,
  displayName: DisplayName,
  username: Schema.NullOr(Username),
  preferences: Preferences
})
export type Profile = typeof Profile.Type

export class UsernameTaken extends Schema.TaggedError<UsernameTaken, { readonly brand: unique symbol }>()(
  "UsernameTaken",
  { username: Username }
) {
  override get message() {
    return `The username ${this.username} is already taken`
  }
}

export class BadCredentials extends Schema.TaggedError<BadCredentials, { readonly brand: unique symbol }>()(
  "BadCredentials",
  {}
) {
  override get message() {
    return "That username and password don't match"
  }
}

export class ApiTokenNotFound extends Schema.TaggedError<ApiTokenNotFound, { readonly brand: unique symbol }>()(
  "ApiTokenNotFound",
  { tokenId: ApiTokenId }
) {}

export const passwordSubject = (username: Username): Subject => Subject.make(`password|${username}`)
