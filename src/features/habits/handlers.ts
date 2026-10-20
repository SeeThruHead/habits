import * as Handler from "../../framework/Handler.ts"
import { ArchiveHabit, CreateCategory, CreateHabit, ListHabits, UpdateCategory, UpdateHabit } from "./contract.ts"
import * as Steps from "./steps.ts"

export const createCategory = Handler.make(CreateCategory, Steps.createCategory)

export const updateCategory = Handler.make(UpdateCategory, Steps.updateCategory)

export const createHabit = Handler.make(CreateHabit, Steps.createHabit)

export const updateHabit = Handler.make(UpdateHabit, Steps.updateHabit)

export const archiveHabit = Handler.make(ArchiveHabit, Steps.archiveHabit)

export const listHabits = Handler.make(ListHabits, Steps.listHabits)
