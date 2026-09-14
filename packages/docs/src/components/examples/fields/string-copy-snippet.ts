import { field } from '@rblocks/core/schema'

export const endpoint = field.string({
  label: 'Callback URL',
  widget: 'copy',
})
