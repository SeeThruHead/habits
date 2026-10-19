import { assert, describe, it } from "@effect/vitest"
import { isTraced, spanName } from "./HttpTracing.ts"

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

  it("names a request span by method and path, without the query string", () => {
    assert.strictEqual(spanName({ method: "GET", url: "/auth/oidc/callback?code=secret" }), "GET /auth/oidc/callback")
  })
})
