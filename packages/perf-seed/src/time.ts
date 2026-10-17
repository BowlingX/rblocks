export const DAY = 86_400_000

export function daysFromNow(days: number) {
  return new Date(Date.now() + days * DAY).toISOString()
}
