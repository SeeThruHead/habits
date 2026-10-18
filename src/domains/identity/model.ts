import { Schema } from "effect";
import { DayCutoffHour, TimeZoneName } from "../../kernel/Day.ts";
import { UserId } from "../../kernel/Ids.ts";

export const Subject = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("Subject"));
export type Subject = typeof Subject.Type;

export const DisplayName = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isNonEmpty(),
  Schema.isMaxLength(120),
).pipe(Schema.brand("DisplayName"));
export type DisplayName = typeof DisplayName.Type;

export const ApiTokenName = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isNonEmpty(),
  Schema.isMaxLength(80),
).pipe(Schema.brand("ApiTokenName"));
export type ApiTokenName = typeof ApiTokenName.Type;

export const Secret = Schema.String.check(Schema.isMinLength(32)).pipe(Schema.brand("Secret"));
export type Secret = typeof Secret.Type;

export const SecretHash = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)).pipe(
  Schema.brand("SecretHash"),
);
export type SecretHash = typeof SecretHash.Type;

export const Preferences = Schema.Struct({
  timeZone: TimeZoneName,
  dayCutoffHour: DayCutoffHour,
});
export type Preferences = typeof Preferences.Type;

export const defaultPreferences: Preferences = {
  timeZone: TimeZoneName.make("America/Toronto"),
  dayCutoffHour: DayCutoffHour.make(2),
};

export const User = Schema.Struct({
  id: UserId,
  subject: Subject,
  displayName: DisplayName,
  timeZone: TimeZoneName,
  dayCutoffHour: DayCutoffHour,
});
export type User = typeof User.Type;
