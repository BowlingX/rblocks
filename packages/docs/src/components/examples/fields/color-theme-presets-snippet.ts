import { field } from '@rblocks/core/schema'

export const themeColor = field
  .color({
    label: 'Theme Color',
    presets: [
      { value: '#000000', label: 'Black' },
      { value: '#ffffff', label: 'White' },
    ],
    presetsOnly: true,
  })
  .nullish()
