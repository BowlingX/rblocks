import { field } from '@rblocks/core/schema'

export const summary = field
  .string({ label: 'Summary', widget: 'textarea' })
  .optional()

export const publicKeys = field
  .string({ label: 'Public keys', widget: 'textarea', mono: true })
  .optional()
