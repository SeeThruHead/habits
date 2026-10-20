import { adjust } from "../../domains/tracking/DayCount.ts"
import type { Counts, PendingEntry } from "../../features/log/contract.ts"

export const withPending = (counts: Counts, pending: ReadonlyArray<PendingEntry>): Counts => ({
  ...counts,
  counts: pending.reduce(
    (rows, entry) => adjust(rows, entry.habitId, entry.forDay, entry._tag === "Log" ? 1 : -1),
    counts.counts
  )
})
