import { field } from '@rblocks/core/schema'

export const overlay = field.number({
  label: 'Overlay',
  widget: 'slider',
  min: 0,
  max: 100,
  step: 5,
  unit: '%',
})

export const columns = field
  .number({ label: 'Columns', widget: 'slider', min: 1, max: 6 })
  .int()

export const optional = field
  .number({
    label: 'Optional',
    widget: 'slider',
    min: 0,
    max: 500,
  })
  .optional()
