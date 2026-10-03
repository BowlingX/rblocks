import * as z from 'zod'

export const SeedDefaultSlotsSchema = z
  .union([z.boolean(), z.array(z.string()).min(1)])
  .describe(
    'False creates every slot empty instead of seeded from `defaultSlots`; a list of slot names empties only those. Defaults to true, so children this batch adds land after the seeded content.',
  )
