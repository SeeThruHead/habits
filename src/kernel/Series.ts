export const lastDays = <A>(values: ReadonlyArray<A>, days: number): ReadonlyArray<A> =>
  values.slice(Math.max(0, values.length - days))

export const beforeLast = <A>(values: ReadonlyArray<A>, days: number): ReadonlyArray<A> =>
  values.slice(0, Math.max(0, values.length - days))

export const chunk = <A>(values: ReadonlyArray<A>, size: number): ReadonlyArray<ReadonlyArray<A>> =>
  Array.from({ length: Math.ceil(values.length / size) }, (_, index) => values.slice(index * size, index * size + size))
