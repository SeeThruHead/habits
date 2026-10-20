import { DateTime, Effect, Layer, Option } from "effect"
import { DayCutoffHour, TimeZoneName, dayOf } from "../../kernel/Day.ts"
import { Today } from "../../kernel/Today.ts"
import { LocalLog } from "./LocalLog.ts"

const fallback = { timeZone: TimeZoneName.make("UTC"), dayCutoffHour: DayCutoffHour.make(2) }

export const layer: Layer.Layer<Today, never, LocalLog> = Layer.effect(
  Today,
  Effect.gen(function* () {
    const local = yield* LocalLog

    return Today.of({
      of: Effect.fnUntraced(function* () {
        const saved = yield* local.profile
        const preferences = Option.match(saved, {
          onNone: () => fallback,
          onSome: (view) => view.profile.preferences
        })
        const timeZone = yield* DateTime.zoneMakeNamedEffect(preferences.timeZone).pipe(Effect.orDie)

        return dayOf(yield* DateTime.now, { timeZone, cutoffHour: preferences.dayCutoffHour })
      })
    })
  })
)
