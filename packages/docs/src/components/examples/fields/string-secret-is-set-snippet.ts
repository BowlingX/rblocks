import { field } from '@rblocks/core/schema'

export const apiToken = field.password({
  label: 'API token',
  secretIsSet: true,
})
