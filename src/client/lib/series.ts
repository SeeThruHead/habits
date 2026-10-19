export const visibleDays = (weeks: number, elapsedInWeek: number): number => (weeks - 1) * 7 + elapsedInWeek

export const isWeekly = (weeks: number): boolean => weeks > 4
