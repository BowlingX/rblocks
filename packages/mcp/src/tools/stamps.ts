import { z } from 'zod'

const StampSchema = z.object({
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  createdBy: z.string().nullish().describe('User id, not a display name.'),
  updatedBy: z.string().nullish().describe('User id, not a display name.'),
})

export const STAMP_SHAPE = StampSchema.shape

export const STAMP_NOTE =
  'Each row carries `createdAt`, `updatedAt` and the `createdBy`/`updatedBy` user ids, so content that was already here is distinguishable from content this session made.'

/** Extended by every row type that selects these, so an omitted selection fails to compile. */
export type Stamped = z.infer<typeof StampSchema>

export function stampOf(row: Stamped) {
  return {
    createdAt: row.createdAt ?? null,
    updatedAt: row.updatedAt ?? null,
    createdBy: row.createdBy ?? null,
    updatedBy: row.updatedBy ?? null,
  }
}
