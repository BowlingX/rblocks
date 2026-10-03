import * as z from 'zod'

export const heroRegistry = {
  hero: {
    type: 'hero' as const,
    props: z.object({ title: z.string().default('') }),
    externalFields: [],
  },
}
