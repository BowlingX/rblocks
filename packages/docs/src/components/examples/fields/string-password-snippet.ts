import { field } from '@rblocks/core/schema'

export const currentPassword = field.password({
  label: 'Current password',
  autocomplete: 'current-password',
})
