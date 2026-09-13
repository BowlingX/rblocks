import { field } from '@rblocks/core/schema'

export const displayName = field.string({ label: 'Display name' })

export const rowId = field.string({ widget: 'hidden' }).optional()
