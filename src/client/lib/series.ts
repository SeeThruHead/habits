export const average = (values: ReadonlyArray<number>): number =>
  values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length

export const chunk = <A>(values: ReadonlyArray<A>, size: number): ReadonlyArray<ReadonlyArray<A>> =>
  Array.from({ length: Math.ceil(values.length / size) }, (_, index) => values.slice(index * size, index * size + size))

export const lastDays = (values: ReadonlyArray<number>, days: number): ReadonlyArray<number> =>
  values.slice(Math.max(0, values.length - days))

export const beforeLast = (values: ReadonlyArray<number>, days: number): ReadonlyArray<number> =>
  values.slice(0, Math.max(0, values.length - days))

export const columnAverage = (lanes: ReadonlyArray<ReadonlyArray<number>>): ReadonlyArray<number> =>
  (lanes[0] ?? []).map((_, day) => average(lanes.map((lane) => lane[day] ?? 0)))

export const percent = (values: ReadonlyArray<number>): number => Math.round(average(values) * 100)

export const weeklyAverages = (values: ReadonlyArray<number>): ReadonlyArray<number> => chunk(values, 7).map(average)

export const visibleDays = (weeks: number, elapsedInWeek: number): number => (weeks - 1) * 7 + elapsedInWeek

export const isWeekly = (weeks: number): boolean => weeks > 4
