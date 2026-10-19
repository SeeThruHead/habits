import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import * as HttpTracing from "./HttpTracing.ts"
import { isTraced, spanName } from "./HttpTracing.ts"

const innerSpan = Effect.currentSpan.pipe(
  Effect.withSpan("Inner"),
  Effect.map((span) => HttpServerResponse.text(span.spanId === "noop" ? "untraced" : "traced"))
)

const probe = Layer.mergeAll(
  HttpRouter.add("POST", "/otel/v1/traces", innerSpan),
  HttpRouter.add("POST", "/rpc", innerSpan),
  HttpTracing.untracedRequests
).pipe(Layer.provide(HttpTracing.layer))

const spansInside = (path: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => HttpRouter.toWebHandler(probe, { disableLogger: true })),
    ({ handler }) =>
      Effect.promise(() => handler(new Request(`http://habits.test${path}`, { method: "POST" })).then((r) => r.text())),
    ({ dispose }) => Effect.promise(dispose)
  )

describe("HttpTracing", () => {
  it("traces the API, MCP and sign-in, and leaves health checks, static files and trace uploads alone", () => {
    assert.isTrue(isTraced("/rpc"))
    assert.isTrue(isTraced("/mcp"))
    assert.isTrue(isTraced("/auth/login"))
    assert.isTrue(isTraced("/auth/oidc/callback?code=abc"))
    assert.isFalse(isTraced("/healthz"))
    assert.isFalse(isTraced("/"))
    assert.isFalse(isTraced("/assets/app-3f9a.js"))
    assert.isFalse(isTraced("/otel/v1/traces"))
  })

  it.effect("work done while handling an untraced request creates no spans, so it can't start stray traces", () =>
    Effect.gen(function* () {
      assert.strictEqual(yield* spansInside("/otel/v1/traces"), "untraced")
      assert.strictEqual(yield* spansInside("/rpc"), "traced")
    })
  )

  it("names a request span by method and path, without the query string", () => {
    assert.strictEqual(spanName({ method: "GET", url: "/auth/oidc/callback?code=secret" }), "GET /auth/oidc/callback")
  })
})
