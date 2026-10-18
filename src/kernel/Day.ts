import { DateTime, Option, Schema } from "effect";

export const Day = Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)).pipe(
  Schema.brand("Day"),
);
export type Day = typeof Day.Type;

export const DayCutoffHour = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 })).pipe(
  Schema.brand("DayCutoffHour"),
);
export type DayCutoffHour = typeof DayCutoffHour.Type;

export const TimeZoneName = Schema.String.check(
  Schema.makeFilter(
    (zone: string) => Option.isSome(DateTime.zoneMakeNamed(zone)) || "unknown IANA time zone",
  ),
).pipe(Schema.brand("TimeZoneName"));
export type TimeZoneName = typeof TimeZoneName.Type;

export type DayClock = {
  readonly timeZone: DateTime.TimeZone;
  readonly cutoffHour: DayCutoffHour;
};

export const dayOf = (instant: DateTime.DateTime, clock: DayClock): Day =>
  Day.make(
    instant.pipe(
      DateTime.subtract({ hours: clock.cutoffHour }),
      DateTime.setZone(clock.timeZone),
      DateTime.formatIsoDate,
    ),
  );

export const isAfter = (day: Day, other: Day): boolean => day > other;
