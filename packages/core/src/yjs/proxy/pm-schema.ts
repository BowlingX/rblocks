import { getSchema } from '@tiptap/core'

import { buildExtensions } from '#tiptap/extensions'

let _pmSchema: ReturnType<typeof getSchema> | null = null

export function getPmSchema() {
  return (_pmSchema ??= getSchema(buildExtensions()))
}
