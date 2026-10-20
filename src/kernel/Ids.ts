import { Schema } from "effect"

const Uuid7 = Schema.String.check(Schema.isUUID(7))

export const UserId = Uuid7.pipe(Schema.brand("UserId"))
export type UserId = typeof UserId.Type

export const CategoryId = Uuid7.pipe(Schema.brand("CategoryId"))
export type CategoryId = typeof CategoryId.Type

export const HabitId = Uuid7.pipe(Schema.brand("HabitId"))
export type HabitId = typeof HabitId.Type

export const EntryId = Uuid7.pipe(Schema.brand("EntryId"))
export type EntryId = typeof EntryId.Type

export const DeviceId = Uuid7.pipe(Schema.brand("DeviceId"))
export type DeviceId = typeof DeviceId.Type

export const AuditId = Uuid7.pipe(Schema.brand("AuditId"))
export type AuditId = typeof AuditId.Type

export const ApiTokenId = Uuid7.pipe(Schema.brand("ApiTokenId"))
export type ApiTokenId = typeof ApiTokenId.Type

export const SessionId = Uuid7.pipe(Schema.brand("SessionId"))
export type SessionId = typeof SessionId.Type

export const OutboxId = Uuid7.pipe(Schema.brand("OutboxId"))
export type OutboxId = typeof OutboxId.Type

export const BoardId = Uuid7.pipe(Schema.brand("BoardId"))
export type BoardId = typeof BoardId.Type

export const PushDeviceId = Uuid7.pipe(Schema.brand("PushDeviceId"))
export type PushDeviceId = typeof PushDeviceId.Type
