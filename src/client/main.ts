import "@fontsource-variable/nunito"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "./base.css"
import { Layer, Stream } from "effect"
import { Runtime } from "foldkit"
import * as Subscription from "foldkit/subscription"
import { ApiClient, AuthClient } from "./api/ApiClient.ts"
import { AppVersion } from "./api/AppVersion.ts"
import { BrowserPush } from "./api/BrowserPush.ts"
import { LocalLog } from "./api/LocalLog.ts"
import { BrowserCrypto } from "@effect/platform-browser"
import * as Telemetry from "./api/Telemetry.ts"
import { view } from "./app/AppView.ts"
import { Message } from "./app/messages.ts"
import { Model, initial } from "./app/model.ts"
import type { Model as AppModel } from "./app/model.ts"
import { init, update } from "./app/update.ts"

const origin = globalThis.location.origin

const subscriptions = Subscription.make<AppModel, Message>()((entry) => ({
  resize: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.fromEventListener(globalThis, "resize").pipe(
          Stream.map(() => Message.Resized({ width: globalThis.innerWidth }))
        )
    }
  ),
  visible: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.merge(
          Stream.fromEventListener(document, "visibilitychange").pipe(
            Stream.filter(() => document.visibilityState === "visible")
          ),
          Stream.fromEventListener(globalThis, "online")
        ).pipe(Stream.map(() => Message.Resumed()))
    }
  ),
  hidden: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.merge(
          Stream.fromEventListener(document, "visibilitychange").pipe(
            Stream.filter(() => document.visibilityState === "hidden")
          ),
          Stream.fromEventListener(globalThis, "pagehide")
        ).pipe(Stream.map(() => Message.Hidden()))
    }
  )
}))

Runtime.run(
  Runtime.makeApplication({
    Model,
    init: () => init(initial(globalThis.innerWidth, origin)),
    update,
    view: (model, h) => ({ title: "habits", body: view(model, h) }),
    subscriptions,
    container: document.getElementById("app"),
    resources: Layer.mergeAll(
      ApiClient.layer(origin),
      AuthClient.layer(origin),
      AppVersion.layer(origin),
      BrowserPush.layer,
      LocalLog.browser,
      BrowserCrypto.layer,
      Telemetry.layer(origin)
    )
  })
)
