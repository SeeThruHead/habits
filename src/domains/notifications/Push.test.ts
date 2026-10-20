import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { InvalidPushKeys, NoPushDevices, NoticeBody, PushEndpoint, isGone, testNotice } from "./Push.ts"

describe("Push", () => {
  it("a test notice says notifications work unless given its own words", () => {
    assert.match(testNotice(undefined).body, /Notifications are on/)
    assert.strictEqual(testNotice(NoticeBody.make("Hi")).body, "Hi")
    assert.strictEqual(testNotice(undefined).path, "/")
  })

  it("a push service saying 404 or 410 means the device is gone", () => {
    assert.isTrue(isGone(404))
    assert.isTrue(isGone(410))
    assert.isFalse(isGone(201))
    assert.isFalse(isGone(429))
  })

  it("only https push endpoints are accepted", () => {
    assert.isTrue(Schema.is(PushEndpoint)("https://web.push.apple.com/abc"))
    assert.isFalse(Schema.is(PushEndpoint)("http://evil.example/abc"))
  })

  it("refusals explain what to do next", () => {
    assert.match(new NoPushDevices({}).message, /Settings/)
    assert.match(new InvalidPushKeys({}).message, /off and on again/)
  })
})
