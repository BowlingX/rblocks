import * as z from 'zod'

export const uuidSchema = z.uuid()

export function isUuid(value: unknown): value is string {
  return uuidSchema.safeParse(value).success
}
