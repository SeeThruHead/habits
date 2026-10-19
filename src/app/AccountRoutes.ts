import { Duration, Effect, Option, Schema } from "effect"
import { Cookies, Headers, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { DisplayName, Password, Username } from "../domains/identity/Account.ts"
import * as Sessions from "../features/account/sessions.ts"
import { sessionCookie } from "../framework/Authentication.ts"

const SignUpBody = Schema.Struct({ username: Username, password: Password, displayName: DisplayName })

const LogInBody = Schema.Struct({ username: Username, password: Password })

export type CookiePolicy = { readonly secure: boolean }

const cookieOptions = (policy: CookiePolicy) =>
  ({
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: policy.secure,
    maxAge: Duration.days(30)
  }) as const

const failure = (status: number, message: string) => HttpServerResponse.json({ error: message }, { status })

const withSession = (policy: CookiePolicy) => (secret: string) =>
  HttpServerResponse.json({ ok: true }).pipe(
    Effect.flatMap(HttpServerResponse.setCookie(sessionCookie, secret, cookieOptions(policy)))
  )

const invalid = (error: { readonly message: string }) => failure(400, error.message)

const sessionToken = (request: HttpServerRequest.HttpServerRequest): Option.Option<string> =>
  Headers.get(request.headers, "cookie").pipe(
    Option.flatMap((header) => Option.fromNullishOr(Cookies.parseHeader(header)[sessionCookie]))
  )

type Needs = Effect.Services<ReturnType<typeof Sessions.signUp>> | Effect.Services<ReturnType<typeof Sessions.logOut>>

const signUp = (policy: CookiePolicy) =>
  HttpServerRequest.schemaBodyJson(SignUpBody).pipe(
    Effect.flatMap(Sessions.signUp),
    Effect.flatMap(withSession(policy)),
    Effect.catchTags({
      UsernameTaken: (error) => failure(409, error.message),
      SchemaError: invalid
    })
  )

const logIn = (policy: CookiePolicy) =>
  HttpServerRequest.schemaBodyJson(LogInBody).pipe(
    Effect.flatMap(Sessions.logIn),
    Effect.flatMap(withSession(policy)),
    Effect.catchTags({
      BadCredentials: (error) => failure(401, error.message),
      SchemaError: () => failure(401, "That username and password don't match")
    })
  )

const logOut = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest
  const token = sessionToken(request)
  if (Option.isSome(token)) yield* Sessions.logOut(token.value)

  return yield* HttpServerResponse.json({ ok: true }).pipe(
    Effect.flatMap(HttpServerResponse.expireCookie(sessionCookie, { path: "/" }))
  )
})

export const layer = (policy: CookiePolicy, passwordLogin = true) =>
  HttpRouter.use(
    Effect.fnUntraced(function* (router) {
      const context = yield* Effect.context<Needs>()
      const disabled = failure(403, "Use Pocket ID to sign in")

      yield* router.add(
        "POST",
        "/auth/signup",
        (passwordLogin ? signUp(policy) : disabled).pipe(Effect.provideContext(context))
      )
      yield* router.add(
        "POST",
        "/auth/login",
        (passwordLogin ? logIn(policy) : disabled).pipe(Effect.provideContext(context))
      )
      yield* router.add("POST", "/auth/logout", logOut.pipe(Effect.provideContext(context)))
    })
  )
