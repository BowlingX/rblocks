import { field } from '@rblocks/core/schema'

export const countries = field
  .enum({
    label: 'Country',
    widget: 'combobox',
    placeholder: 'Pick a country',
    options: [
      { value: 'us', label: 'United States' },
      { value: 'ca', label: 'Canada' },
      { value: 'de', label: 'Germany' },
    ],
  })
  .default('us')
  .nullable()
