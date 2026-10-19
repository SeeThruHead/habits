import { Duration, Effect, Option, Schema } from "effect"
import { Cookies, Headers, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { DisplayName, Subject } from "../domains/identity/Account.ts"
import * as Sessions from "../features/account/sessions.ts"
import { sessionCookie } from "../framework/Authentication.ts"
import { Oidc } from "../framework/Oidc.ts"
import type { CookiePolicy } from "./AccountRoutes.ts"

const attemptCookie = "habits_login"
const Claims = Schema.Struct({ subject: Subject, displayName: DisplayName })
const cookieOptions = (policy: CookiePolicy) =>
  ({
    httpOnly: true,
    sameSite: "lax",
    secure: policy.secure,
    path: "/auth/oidc",
    maxAge: Duration.minutes(10)
  }) as const

const login = Effect.fn("OidcRoutes.login")(function* (policy: CookiePolicy) {
  const oidc = yield* Oidc
  const attempt = yield* oidc.begin
  return yield* HttpServerResponse.redirect(attempt.url).pipe(
    HttpServerResponse.setCookie(attemptCookie, attempt.state, cookieOptions(policy))
  )
})

const callback = Effect.fn("OidcRoutes.callback")(function* (policy: CookiePolicy, redirectUri: URL) {
  const request = yield* HttpServerRequest.HttpServerRequest
  const oidc = yield* Oidc
  const cookie = Headers.get(request.headers, "cookie").pipe(
    Option.flatMap((header) => Option.fromNullishOr(Cookies.parseHeader(header)[attemptCookie]))
  )
  if (Option.isNone(cookie)) return HttpServerResponse.text("Login expired. Please start again.", { status: 400 })
  const url = new URL(request.url, redirectUri)
  const claims = yield* oidc.complete(cookie.value, url)
  const input = yield* Schema.decodeEffect(Claims)(claims)
  const secret = yield* Sessions.oidcLogin(input)
  return yield* HttpServerResponse.redirect("/").pipe(
    HttpServerResponse.setCookie(sessionCookie, secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: policy.secure,
      path: "/",
      maxAge: Duration.days(30)
    }),
    Effect.flatMap(HttpServerResponse.expireCookie(attemptCookie, { path: "/auth/oidc" }))
  )
})

const failure = (effect: ReturnType<typeof callback>) =>
  effect.pipe(
    Effect.catchTags({
      OidcError: (error) => Effect.succeed(HttpServerResponse.text(error.message, { status: 400 })),
      SchemaError: () =>
        Effect.succeed(HttpServerResponse.text("Pocket ID returned an invalid profile.", { status: 400 }))
    })
  )

type Needs = Oidc | Effect.Services<ReturnType<typeof Sessions.oidcLogin>>

export const layer = (policy: CookiePolicy, redirectUri: URL) =>
  HttpRouter.use(
    Effect.fnUntraced(function* (router) {
      const context = yield* Effect.context<Needs>()
      yield* router.add(
        "GET",
        "/auth/oidc/login",
        login(policy).pipe(
          Effect.catchTag("OidcError", (error) =>
            Effect.succeed(HttpServerResponse.text(error.message, { status: 503 }))
          ),
          Effect.provideContext(context)
        )
      )
      yield* router.add(
        "GET",
        "/auth/oidc/callback",
        failure(callback(policy, redirectUri)).pipe(Effect.provideContext(context))
      )
    })
  )
