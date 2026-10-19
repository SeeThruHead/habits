import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import {
  ApiTokenNotFound,
  BadCredentials,
  Password,
  PreferencesPatch,
  StoredSettings,
  Username,
  UsernameTaken,
  applyPatch,
  defaultPreferences,
  defaultSettings,
  passwordSubject
} from "./model.ts"
import { ApiTokenId } from "../../kernel/Ids.ts"

describe("identity model", () => {
  it("usernames are lowercase handles and passwords have a minimum length", () => {
    assert.isTrue(Schema.is(Username)("shane.k"))
    assert.isFalse(Schema.is(Username)("Shane"))
    assert.isFalse(Schema.is(Username)("ab"))
    assert.isFalse(Schema.is(Password)("short"))
    assert.isTrue(Schema.is(Password)("long enough"))
  })

  it.prop("a patch changes exactly the fields it names", { patch: Arbitrary.schema(PreferencesPatch) }, ({ patch }) => {
    const patched = applyPatch(defaultPreferences, patch)

    Object.entries(defaultPreferences).forEach(([key, value]) => {
      const changed = Object.hasOwn(patch, key)
      assert.deepStrictEqual(Reflect.get(patched, key), changed ? Reflect.get(patch, key) : value)
    })
  })

  it("settings saved before a field existed decode with that field's default", () => {
    const decoded = Schema.decodeUnknownSync(StoredSettings)({ away: true })

    assert.deepStrictEqual(decoded, { ...defaultSettings, away: true })
  })

  it("password accounts get their own subject, apart from single sign-on ones", () => {
    assert.strictEqual(passwordSubject(Username.make("shane")), "password|shane")
  })

  it("errors explain themselves in plain words", () => {
    assert.strictEqual(
      new UsernameTaken({ username: Username.make("shane") }).message,
      "The username shane is already taken"
    )
    assert.strictEqual(new BadCredentials().message, "That username and password don't match")
    assert.strictEqual(
      new ApiTokenNotFound({ tokenId: ApiTokenId.make("01900000-0000-7000-8000-000000000001") })._tag,
      "ApiTokenNotFound"
    )
  })
})
