import { ApiTokenId } from "../../kernel/Ids.ts"
import { Schema } from "effect"

export const ApiTokenName = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(80)).pipe(
  Schema.brand("ApiTokenName")
)

export type ApiTokenName = typeof ApiTokenName.Type

export const Secret = Schema.String.check(Schema.isMinLength(32)).pipe(Schema.brand("Secret"))

export type Secret = typeof Secret.Type

export const SecretHash = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)).pipe(Schema.brand("SecretHash"))

export type SecretHash = typeof SecretHash.Type

export const ApiTokenSummary = Schema.Struct({
  id: ApiTokenId,
  name: ApiTokenName,
  createdAt: Schema.DateTimeUtcFromString
})

export type ApiTokenSummary = typeof ApiTokenSummary.Type

export class ApiTokenNotFound extends Schema.TaggedError<ApiTokenNotFound, { readonly brand: unique symbol }>()(
  "ApiTokenNotFound",
  { tokenId: ApiTokenId }
) {}
