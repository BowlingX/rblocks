import type { RJSFSchema } from '@rjsf/utils'
import type * as z from 'zod'

import { intersectionSides } from '#schema/json-schema.js'

/** Each side of an `.and()` with its `allOf` member, or with the whole node once zod has folded the members into it. */
export function intersectionSchemas(
  unwrapped: z.ZodType,
  json: RJSFSchema | undefined,
) {
  const members = json?.allOf as RJSFSchema[] | undefined
  return intersectionSides(unwrapped).map(
    (side, index) => [side, members?.[index] ?? json] as const,
  )
}
