import { field } from '@rblocks/core/schema'

export const endpoint = field.string({
  label: 'Callback URL',
  copy: true,
  mono: true,
  readonly: true,
})
