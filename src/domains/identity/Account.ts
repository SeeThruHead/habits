import { UserId } from "../../kernel/Ids.ts"
import { Schema } from "effect"
import { Preferences } from "./Preferences.ts"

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
  Schema.isNonEmpty({ message: "enter a password" }),
  Schema.isMaxLength(200)
).pipe(Schema.brand("Password"))

export type Password = typeof Password.Type

export const PasswordHash = Schema.String.check(Schema.isPattern(/^\$argon2id\$/)).pipe(Schema.brand("PasswordHash"))

export type PasswordHash = typeof PasswordHash.Type

export const User = Schema.Struct({
  id: UserId,
  subject: Subject,
  displayName: DisplayName,
  preferences: Preferences
})

export type User = typeof User.Type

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

export const passwordSubject = (username: Username): Subject => Subject.make(`password|${username}`)
